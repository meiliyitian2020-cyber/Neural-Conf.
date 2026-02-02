import time
import threading
import uuid
from sqlalchemy.orm import Session
from . import models, crud, database
from .llm import LLMClient
from .sse import stream_manager # Import StreamManager
from .logger import logger

class LoopEngine:
    def __init__(self):
        self.running = True
        self.thread = threading.Thread(target=self._loop)
        self.thread.daemon = True
    
    def start(self):
        self.thread.start()
        
    def _loop(self):
        logger.info("[LoopEngine] Starting main loop")
        while self.running:
            try:
                self._process_active_sessions()
            except Exception as e:
                logger.error(f"[LoopEngine] Engine Loop Error: {e}", exc_info=True)
                print(f"Engine Loop Error: {e}")
            time.sleep(2) # Check every 2 seconds

    def _process_active_sessions(self):
        # Create a new DB session for each check to ensure we see the latest data
        db = database.SessionLocal()
        try:
            # Find active sessions - use fresh query to see latest status
            active_sessions = db.query(models.Session).filter(models.Session.status == "active").all()
            
            if active_sessions:
                logger.info(f"[LoopEngine] Found {len(active_sessions)} active session(s) to process")
                print(f"[Engine] Checking {len(active_sessions)} active session(s)")
                for session in active_sessions:
                    logger.debug(f"[LoopEngine] Active session: {session.name} (ID: {session.id[:8]}...)")
            else:
                # Log every 30 seconds when no active sessions (reduce noise)
                if not hasattr(self, '_last_no_sessions_log') or time.time() - self._last_no_sessions_log > 30:
                    logger.debug("[LoopEngine] No active sessions found")
                    self._last_no_sessions_log = time.time()
            
            for session in active_sessions:
                try:
                    # Refresh session to ensure we have latest data
                    db.refresh(session)
                    logger.info(f"[LoopEngine] Processing session: {session.name} (ID: {session.id[:8]}...)")
                    self._process_session(db, session)
                except Exception as session_error:
                    logger.error(f"[LoopEngine] Error processing session {session.name}: {session_error}", exc_info=True)
                    # 如果处理会话时出错，停止该会话避免无限重试
                    try:
                        session.status = "stopped"
                        db.commit()
                        stream_manager.broadcast("status_change", {"id": session.id, "status": "stopped"})
                        logger.warning(f"[LoopEngine] Session {session.name} stopped due to processing error")
                    except Exception as stop_error:
                        logger.error(f"[LoopEngine] Failed to stop session {session.name}: {stop_error}")
        finally:
            db.close()

    def _select_next_role(self, db: Session, session: models.Session, roles: list) -> models.Role:
        """
        选择下一个发言的角色
        
        算法：
        1. 查询锚点后的最后一条 AI 消息
        2. 根据该消息的角色 order_index 选择下一位
        3. 如果是最大 order_index，循环回到最小
        4. 考虑总结者和权重逻辑
        
        需求: 2.1, 2.2, 2.3, 2.4
        """
        # 获取锚点消息
        anchor_msg = db.query(models.Message).filter(
            models.Message.session_id == session.id,
            models.Message.is_anchor == True
        ).first()
        
        # 获取锚点后的最后一条 AI 消息
        if anchor_msg:
            last_ai_msg = db.query(models.Message).filter(
                models.Message.session_id == session.id,
                models.Message.type == 'ai',
                models.Message.created_at >= anchor_msg.created_at
            ).order_by(models.Message.created_at.desc()).first()
            logger.debug(f"[LoopEngine] _select_next_role: anchor found, last_ai_msg={last_ai_msg.role.name if last_ai_msg else None}")
            print(f"[Engine] _select_next_role: anchor found, last_ai_msg={last_ai_msg.role.name if last_ai_msg else None}")
        else:
            last_ai_msg = db.query(models.Message).filter(
                models.Message.session_id == session.id,
                models.Message.type == 'ai'
            ).order_by(models.Message.created_at.desc()).first()
            logger.debug(f"[LoopEngine] _select_next_role: no anchor, last_ai_msg={last_ai_msg.role.name if last_ai_msg else None}")
            print(f"[Engine] _select_next_role: no anchor, last_ai_msg={last_ai_msg.role.name if last_ai_msg else None}")
        
        # 按 order_index 排序角色
        sorted_roles = sorted(roles, key=lambda r: r.order_index)
        
        if not last_ai_msg:
            # 第一次生成，选择 order_index 最小的非总结者角色
            for role in sorted_roles:
                if not getattr(role, 'is_summarizer', False):
                    logger.info(f"[LoopEngine] First generation: selecting first non-summarizer role: {role.name}")
                    return role
            logger.info(f"[LoopEngine] All roles are summarizers, selecting first role: {sorted_roles[0].name}")
            return sorted_roles[0]  # 如果所有角色都是总结者，返回第一个
        
        # 找到上一个发言的角色
        last_role = next((r for r in roles if r.id == last_ai_msg.role_id), None)
        if not last_role:
            # 如果找不到上一个角色，选择第一个非总结者角色
            logger.warning(f"[LoopEngine] Cannot find last role for message {last_ai_msg.id}, selecting first non-summarizer")
            for role in sorted_roles:
                if not getattr(role, 'is_summarizer', False):
                    return role
            return sorted_roles[0]  # 如果所有角色都是总结者，返回第一个
        
        # 检查权重逻辑 (需求: 4.1, 4.2, 4.3, 4.5)
        speak_weight = getattr(last_role, 'speak_weight', 1)
        if speak_weight > 1:
            consecutive_count = self._count_consecutive_messages(db, session, last_role, anchor_msg)
            logger.debug(f"[LoopEngine] Weight check: {last_role.name} has speak_weight={speak_weight}, consecutive_count={consecutive_count}")
            print(f"[Engine] Weight check: {last_role.name} has speak_weight={speak_weight}, consecutive_count={consecutive_count}")
            if consecutive_count < speak_weight:
                # 继续让该角色发言
                logger.info(f"[LoopEngine] Continuing with {last_role.name} (consecutive_count {consecutive_count} < speak_weight {speak_weight})")
                print(f"[Engine] Continuing with {last_role.name} (consecutive_count {consecutive_count} < speak_weight {speak_weight})")
                return last_role
            else:
                logger.info(f"[LoopEngine] {last_role.name} reached speak_weight limit ({consecutive_count} >= {speak_weight}), selecting next role")
                print(f"[Engine] {last_role.name} reached speak_weight limit ({consecutive_count} >= {speak_weight}), selecting next role")
        
        # 选择下一个角色
        current_index = sorted_roles.index(last_role)
        next_index = (current_index + 1) % len(sorted_roles)
        next_role = sorted_roles[next_index]
        
        logger.debug(f"[LoopEngine] _select_next_role: last_role={last_role.name}, current_index={current_index}, next_index={next_index}, next_role={next_role.name}")
        print(f"[Engine] _select_next_role: last_role={last_role.name}, current_index={current_index}, next_index={next_index}, next_role={next_role.name}")
        
        # 检查总结者逻辑 (需求: 3.1, 3.2, 3.3)
        # 仅在 current_loop == max_loops 时选择总结者角色
        # 在其他轮次跳过总结者角色
        current_loop = self._calculate_current_loop(db, session, roles, anchor_msg)
        
        logger.debug(f"[LoopEngine] _select_next_role: current_loop={current_loop}, max_loops={session.max_loops}")
        print(f"[Engine] _select_next_role: current_loop={current_loop}, max_loops={session.max_loops}")
        
        # 跳过所有总结者角色，直到找到非总结者或当前轮次等于最大轮次
        attempts = 0
        max_attempts = len(sorted_roles)  # 防止无限循环
        
        while attempts < max_attempts:
            if getattr(next_role, 'is_summarizer', False):
                if current_loop != session.max_loops:
                    # 当前轮次不等于最大轮次，跳过总结者
                    logger.debug(f"[LoopEngine] Skipping summarizer role {next_role.name} (current_loop={current_loop}, max_loops={session.max_loops})")
                    print(f"[Engine] Skipping summarizer role {next_role.name} (current_loop={current_loop}, max_loops={session.max_loops})")
                    next_index = (next_index + 1) % len(sorted_roles)
                    next_role = sorted_roles[next_index]
                    attempts += 1
                else:
                    # 当前轮次等于最大轮次，选择总结者
                    logger.info(f"[LoopEngine] Selecting summarizer role {next_role.name} (current_loop={current_loop}, max_loops={session.max_loops})")
                    print(f"[Engine] Selecting summarizer role {next_role.name} (current_loop={current_loop}, max_loops={session.max_loops})")
                    break
            else:
                # 找到非总结者角色
                logger.debug(f"[LoopEngine] Found non-summarizer role: {next_role.name}")
                print(f"[Engine] Found non-summarizer role: {next_role.name}")
                break
        
        logger.info(f"[LoopEngine] Selected next role: {next_role.name} (order_index={next_role.order_index})")
        return next_role

    def _count_consecutive_messages(self, db: Session, session: models.Session, 
                                    role: models.Role, anchor_msg: models.Message) -> int:
        """
        统计角色从最后一次被打断后的连续发言次数
        
        需求: 4.1, 4.2, 4.4
        仅统计未被其他角色打断的连续消息
        """
        if anchor_msg:
            messages = db.query(models.Message).filter(
                models.Message.session_id == session.id,
                models.Message.type == 'ai',
                models.Message.created_at >= anchor_msg.created_at
            ).order_by(models.Message.created_at.desc()).all()
        else:
            messages = db.query(models.Message).filter(
                models.Message.session_id == session.id,
                models.Message.type == 'ai'
            ).order_by(models.Message.created_at.desc()).all()
        
        count = 0
        for msg in messages:
            if msg.role_id == role.id:
                count += 1
            else:
                break  # 被其他角色打断
        
        print(f"[Engine] _count_consecutive_messages: {role.name} has {count} consecutive messages")
        return count

    def _calculate_current_loop(self, db: Session, session: models.Session, 
                                roles: list, anchor_msg: models.Message) -> int:
        """
        计算当前循环轮次
        
        基于锚点后的 AI 消息数和非总结者角色数计算轮次
        
        需求: 3.1, 7.4
        """
        if not anchor_msg:
            return 1
        
        # 统计锚点后的 AI 消息数量
        ai_message_count = db.query(models.Message).filter(
            models.Message.session_id == session.id,
            models.Message.type == 'ai',
            models.Message.created_at >= anchor_msg.created_at
        ).count()
        
        # 计算非总结者角色数量
        non_summarizer_count = sum(1 for r in roles if not getattr(r, 'is_summarizer', False))
        if non_summarizer_count == 0:
            return 1
        
        # 计算当前轮次
        # 例如：3个角色，9条消息 -> (9-1)//3+1 = 3
        # 例如：3个角色，1条消息 -> (1-1)//3+1 = 1
        # 例如：3个角色，4条消息 -> (4-1)//3+1 = 2
        if ai_message_count == 0:
            return 1
        return (ai_message_count - 1) // non_summarizer_count + 1

    def _build_context(self, db: Session, session: models.Session, 
                       role: models.Role) -> list:
        """
        构建角色的上下文 - 实现上下文隔离（递纸条）
        
        普通角色：仅包含锚点消息和锚点之前的消息
        私密响应者：额外包含锚点之后的所有用户消息，添加 [私密指令] 标记
        
        需求: 5.1, 5.2, 5.3, 5.4, 5.5
        """
        context_messages = []
        
        # 获取锚点消息
        anchor_msg = db.query(models.Message).filter(
            models.Message.session_id == session.id,
            models.Message.is_anchor == True
        ).first()
        
        is_private_respondent = getattr(role, 'is_private_respondent', False)
        logger.debug(f"[LoopEngine] _build_context for {role.name}: anchor_msg={'found' if anchor_msg else 'not found'}, is_private_respondent={is_private_respondent}")
        print(f"[Engine] _build_context for {role.name}: anchor_msg={'found' if anchor_msg else 'not found'}, is_private_respondent={is_private_respondent}")
        
        # 创建角色名称映射
        role_map = {r.id: r.name for r in session.roles}
        
        if anchor_msg:
            # 1. 添加锚点之前的消息（所有角色都能看到）
            pre_anchor_msgs = db.query(models.Message).filter(
                models.Message.session_id == session.id,
                models.Message.created_at < anchor_msg.created_at
            ).order_by(models.Message.created_at.desc()).limit(10).all()
            pre_anchor_msgs.reverse()  # 按时间正序
            
            print(f"[Engine] Found {len(pre_anchor_msgs)} pre-anchor messages for context")
            logger.debug(f"[LoopEngine] Found {len(pre_anchor_msgs)} pre-anchor messages for context")
            
            for msg in pre_anchor_msgs:
                if msg.type == "user":
                    context_messages.append({
                        "role": "user", 
                        "content": msg.content
                    })
                else:
                    # AI 消息，添加角色标识
                    role_name = role_map.get(msg.role_id, "AI")
                    context_messages.append({
                        "role": "assistant",
                        "content": f"[{role_name}]: {msg.content}"
                    })
            
            # 2. 添加锚点消息（所有角色都能看到）
            context_messages.append({
                "role": "user",
                "content": anchor_msg.content
            })
            logger.debug(f"[LoopEngine] Added anchor message: {anchor_msg.content[:50]}...")
            # 不使用print避免编码问题
            
            # 3. 如果是私密响应者，添加锚点后的所有用户消息
            if is_private_respondent:
                post_anchor_user_msgs = db.query(models.Message).filter(
                    models.Message.session_id == session.id,
                    models.Message.type == 'user',
                    models.Message.is_anchor == False,
                    models.Message.created_at > anchor_msg.created_at
                ).order_by(models.Message.created_at).all()
                
                logger.debug(f"[LoopEngine] Private respondent: found {len(post_anchor_user_msgs)} post-anchor user messages")
                print(f"[Engine] Private respondent: found {len(post_anchor_user_msgs)} post-anchor user messages")
                
                for msg in post_anchor_user_msgs:
                    context_messages.append({
                        "role": "user",
                        "content": f"[私密指令]: {msg.content}"
                    })
                    logger.debug(f"[LoopEngine] Added private message: [私密指令]: {msg.content[:30]}...")
                    # 不使用print避免编码问题
            
            # 4. 普通角色不包含锚点后的用户消息（实现上下文隔离）
            # 这是通过上面的条件判断自然实现的
            
        else:
            # 没有锚点消息，获取最近的消息（向后兼容）
            recent_msgs = db.query(models.Message).filter(
                models.Message.session_id == session.id
            ).order_by(models.Message.created_at.desc()).limit(10).all()
            recent_msgs.reverse()  # 按时间正序
            
            logger.debug(f"[LoopEngine] No anchor found, using {len(recent_msgs)} recent messages")
            print(f"[Engine] No anchor found, using {len(recent_msgs)} recent messages")
            
            for msg in recent_msgs:
                if msg.type == "user":
                    context_messages.append({
                        "role": "user", 
                        "content": msg.content
                    })
                else:
                    # AI 消息，添加角色标识
                    role_name = role_map.get(msg.role_id, "AI")
                    context_messages.append({
                        "role": "assistant",
                        "content": f"[{role_name}]: {msg.content}"
                    })
        
        logger.debug(f"[LoopEngine] Built context with {len(context_messages)} messages for {role.name}")
        print(f"[Engine] Built context with {len(context_messages)} messages for {role.name}")
        return context_messages

    def _check_loop_completion(self, db: Session, session: models.Session, 
                              roles: list) -> bool:
        """
        检查循环是否完成
        
        条件：order_index 最大的角色完成第 max_loops 次发言
        
        需求: 6.1, 6.3
        """
        # 获取锚点消息
        anchor_msg = db.query(models.Message).filter(
            models.Message.session_id == session.id,
            models.Message.is_anchor == True
        ).first()
        
        if not anchor_msg:
            # 没有锚点消息，使用传统逻辑检查
            print(f"[Engine] _check_loop_completion: No anchor found, using traditional logic")
            role_loop_counts = {}
            for r in roles:
                count = db.query(models.Message).filter(
                    models.Message.session_id == session.id,
                    models.Message.role_id == r.id,
                    models.Message.type == 'ai'
                ).count()
                role_loop_counts[r.id] = count
            
            # 检查是否所有角色都达到了 max_loops
            return all(role_loop_counts.get(r.id, 0) >= session.max_loops for r in roles)
        
        # 找到 order_index 最大的角色
        max_order_role = max(roles, key=lambda r: r.order_index)
        
        # 统计该角色在锚点后的发言次数
        max_role_message_count = db.query(models.Message).filter(
            models.Message.session_id == session.id,
            models.Message.role_id == max_order_role.id,
            models.Message.type == 'ai',
            models.Message.created_at >= anchor_msg.created_at
        ).count()
        
        # 计算当前轮次
        current_loop = self._calculate_current_loop(db, session, roles, anchor_msg)
        
        print(f"[Engine] _check_loop_completion: max_order_role={max_order_role.name}, "
              f"message_count={max_role_message_count}, current_loop={current_loop}, "
              f"max_loops={session.max_loops}")
        
        # 循环完成条件：当前轮次达到最大轮次且最大order_index角色已发言
        is_completed = (current_loop >= session.max_loops and 
                       max_role_message_count >= session.max_loops)
        
        print(f"[Engine] _check_loop_completion: is_completed={is_completed}")
        logger.info(f"[LoopEngine] _check_loop_completion: max_order_role={max_order_role.name}, message_count={max_role_message_count}, current_loop={current_loop}, max_loops={session.max_loops}, is_completed={is_completed}")
        return is_completed

    def _process_session(self, db: Session, session: models.Session):
        # 生成唯一的处理ID来跟踪重复生成问题
        process_id = str(uuid.uuid4())[:8]
        logger.info(f"[LoopEngine] === Processing session: {session.name} (ID: {session.id[:8]}...) [ProcessID: {process_id}] ===")
        
        # 1. Determine whose turn it is
        roles = sorted(session.roles, key=lambda r: r.order_index)
        if not roles:
            logger.warning(f"[LoopEngine] [{process_id}] No roles found for session {session.name}, skipping")
            return

        logger.debug(f"[LoopEngine] [{process_id}] Session has {len(roles)} roles: {[r.name for r in roles]}")

        # Check if there's a new user message that needs processing
        # Use fresh query to ensure we see the latest messages
        last_message = db.query(models.Message).filter(
            models.Message.session_id == session.id
        ).order_by(models.Message.created_at.desc()).first()
        
        # Only process if the last message is from a user (not AI)
        # This ensures we only generate AI responses when there's a new user message
        if not last_message:
            # If session is active but has no messages, stop the session
            # This can happen if user cleared messages while session was active
            if session.status == "active":
                logger.warning(f"[LoopEngine] [{process_id}] Session {session.name}: No messages found, stopping session")
                print(f"[Engine] Session {session.name}: No messages found, stopping session")
                session.status = "stopped"
                db.commit()
                stream_manager.broadcast("status_change", {"id": session.id, "status": "stopped"})
            return
        
        logger.info(f"[LoopEngine] [{process_id}] Session {session.name}: Last message - type={last_message.type}, id={last_message.id[:8]}..., created_at={last_message.created_at}")
        print(f"[Engine] Session {session.name}: Last message - type={last_message.type}, id={last_message.id}, created_at={last_message.created_at}")
        
        # 不再强制要求“最后一条消息必须是用户”，
        # 这样多个 AI 角色可以在同一轮对话中依次发言，直到达到 max_loops
        if last_message.type == 'user':
            logger.info(f"[LoopEngine] [{process_id}] Session {session.name}: Found user message (ID: {last_message.id[:8]}...), starting/continuing loop...")
            print(f"[Engine] Session {session.name}: Found user message (ID: {last_message.id}), starting/continuing loop...")
        else:
            logger.info(f"[LoopEngine] [{process_id}] Session {session.name}: Continuing loop after AI message (ID: {last_message.id[:8]}...)...")
            print(f"[Engine] Session {session.name}: Continuing loop after AI message (ID: {last_message.id})...")
        
        # 找到当前会话锚点消息（标记一轮对话的起点）
        anchor_msg = db.query(models.Message).filter(
            models.Message.session_id == session.id, 
            models.Message.is_anchor == True
        ).first()
        
        if anchor_msg:
            logger.debug(f"[LoopEngine] Found anchor message: {anchor_msg.content[:50]}... (created: {anchor_msg.created_at})")
        else:
            logger.debug(f"[LoopEngine] No anchor message found for session {session.name}")
        
        # 检查循环是否完成 (需求: 6.1, 6.2, 6.4)
        is_completed = self._check_loop_completion(db, session, roles)
        logger.info(f"[LoopEngine] [{process_id}] Loop completion check result: {is_completed}")
        
        if is_completed:
            logger.info(f"[LoopEngine] [{process_id}] Loop completed for session {session.name}, setting status to stopped")
            print(f"[Engine] Loop completed for session {session.name}, setting status to stopped")
            session.status = "stopped"
            db.commit()
            # 广播状态变更事件
            stream_manager.broadcast("status_change", {"id": session.id, "status": "stopped"})
            return
        

        # - 优先选择“轮数最少”的角色（保证不会只重复同一个）
        # - 在轮数相同的角色之间，按 order_index 从小到大
        # 使用新的角色选择算法 (需求: 2.5)
        next_role = self._select_next_role(db, session, roles)
        if not next_role:
            # 如果没有可选择的角色，停止会话
            logger.warning(f"[LoopEngine] Session {session.name}: No role selected, stopping session")
            session.status = "stopped"
            print(f"[Engine] Session {session.name}: No role selected, stopping session.")
            db.commit()
            stream_manager.broadcast("status_change", {"id": session.id, "status": "stopped"})
            return
        
        logger.info(f"[LoopEngine] [{process_id}] Session {session.name}: Next role selected by new algorithm: {next_role.name}")
        print(f"[Engine] Session {session.name}: Next role selected by new algorithm: {next_role.name}")
        
        # 2. Build Context (Memory) - 使用新的上下文隔离方法
        logger.debug(f"[LoopEngine] Building context for {next_role.name}")
        context_messages = self._build_context(db, session, next_role)
        logger.debug(f"[LoopEngine] Built context with {len(context_messages)} messages for {next_role.name}")
            
        # 3. Generate Response
        if session.is_demo:
             logger.info(f"[LoopEngine] Processing demo response for {next_role.name}")
             self._process_demo_response(db, session, next_role)
             return

        settings = db.query(models.Settings).first()
        if not settings: 
            logger.error(f"[LoopEngine] No settings found, cannot generate response")
            return 

        client = LLMClient(settings)
        logger.info(f"[LoopEngine] [{process_id}] Starting generation for {next_role.name} in session {session.name} using model {next_role.model_name}")
        print(f"Generating (Stream) for {next_role.name} in session {session.name}...")
        
        # Broadcast START event
        stream_manager.broadcast("stream_start", {
            "session_id": session.id,
            "role_name": next_role.name,
            "role_avatar": next_role.avatar,
            "role_model": next_role.model_name
        })

        full_content = ""
        try:
            # Consume Stream
            stream_gen = client.generate_response_stream(next_role, context_messages, session.master_prompt or "")
            
            chunk_count = 0
            for chunk in stream_gen:
                if chunk:
                    full_content += chunk
                    chunk_count += 1
                    # Debug logging - 使用logger避免编码问题
                    if chunk_count <= 3 or chunk_count % 10 == 0:
                        logger.debug(f"[LoopEngine] [{process_id}] Stream chunk #{chunk_count} for {next_role.name}: length={len(chunk)}")
                    
                    # Broadcast CHUNK event
                    stream_manager.broadcast("stream_chunk", {
                        "session_id": session.id,
                        "chunk": chunk
                    })
        except Exception as e:
            logger.error(f"[LoopEngine] [{process_id}] Stream Error for {next_role.name}: {e}", exc_info=True)
            # 不使用print避免编码问题
            full_content += f"\n[Error: {str(e)}]"
            stream_manager.broadcast("stream_chunk", {"session_id": session.id, "chunk": f"\n[Error: {str(e)}]"})

        # 4. Save Message (Finalize)
        has_line_breaks = '\n' in full_content if full_content else False
        logger.info(f"[LoopEngine] [{process_id}] Saving message for {next_role.name}: length={len(full_content)}, has_breaks={has_line_breaks}")
        # 使用logger记录详细信息，避免print的编码问题
        logger.debug(f"[LoopEngine] [{process_id}] Message details: has_headers={bool(full_content and '#' in full_content)}, content_preview_length=200")
        
        try:
            new_msg = models.Message(
                session_id=session.id,
                role_id=next_role.id,
                content=full_content,
                type='ai'
            )
            db.add(new_msg)
            db.flush()  # 确保消息立即写入数据库，但不提交事务
            db.commit()  # 提交事务，确保数据持久化
            
            # 刷新 session 和 roles，确保下次查询时能看到最新数据
            db.refresh(session)
            # 重新加载 roles 关系，确保数据是最新的
            session.roles  # 触发关系加载
            
            logger.info(f"[LoopEngine] [{process_id}] Message saved with ID: {new_msg.id[:8]}... for {next_role.name}")
            # 使用logger而不是print避免编码问题
            
        except Exception as save_error:
            logger.error(f"[LoopEngine] [{process_id}] Failed to save message for {next_role.name}: {save_error}", exc_info=True)
            # 如果保存失败，停止会话避免无限循环
            session.status = "stopped"
            db.commit()
            stream_manager.broadcast("status_change", {"id": session.id, "status": "stopped"})
            stream_manager.broadcast("stream_end", {"session_id": session.id})
            logger.error(f"[LoopEngine] [{process_id}] Session {session.name} stopped due to message save failure")
            return
        
        # 检查循环是否完成 (需求: 6.1, 6.2, 6.4)
        final_completion_check = self._check_loop_completion(db, session, roles)
        logger.info(f"[LoopEngine] [{process_id}] Final loop completion check after saving message: {final_completion_check}")
        
        if final_completion_check:
            logger.info(f"[LoopEngine] [{process_id}] Loop completed for session {session.name} after message generation, setting status to stopped")
            print(f"[Engine] Loop completed for session {session.name}, setting status to stopped")
            session.status = "stopped"
            db.commit()
            # 广播状态变更事件
            stream_manager.broadcast("status_change", {"id": session.id, "status": "stopped"})
        
        # Broadcast END event
        stream_manager.broadcast("stream_end", {"session_id": session.id})
        logger.info(f"[LoopEngine] [{process_id}] Finished generation for {next_role.name} in session {session.name}")
        print(f"[Engine] Finished generation for {next_role.name}.")
        
        # 立即返回，等待下一次循环检查
        # 这样可以确保数据库事务完全提交，并且下次查询时能看到新消息
        logger.debug(f"[LoopEngine] [{process_id}] === Completed processing session: {session.name} ===")
        return

        # --- Debug Logging Start ---
        # try:
        #     import json
        #     import os
        #     import datetime
            
        #     # Ensure directory exists
        #     log_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "text") 
        #     # Note: Using backend/../text which works if cwd is correct, but safer to use absolute or relative to file
        #     if not os.path.exists(log_dir):
        #         os.makedirs(log_dir, exist_ok=True)
                
        #     timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
        #     filename = f"debug_{session.id[:8]}_{next_role.name}_{timestamp}.json"
        #     filepath = os.path.join(log_dir, filename)
            
        #     debug_data = {
        #         "session_id": session.id,
        #         "role_name": next_role.name,
        #         "timestamp": timestamp,
        #         "system_prompt": f"{session.master_prompt}\n\n{next_role.system_prompt}",
        #         "context_messages": context_messages,
        #         "generated_content": full_content
        #     }
            
        #     with open(filepath, "w", encoding="utf-8") as f:
        #         json.dump(debug_data, f, ensure_ascii=False, indent=2)
                
        #     print(f"Debug log saved to {filepath}")
        # except Exception as e:
        #     print(f"Failed to save debug log: {e}")
        # --- Debug Logging End ---

    def _process_demo_response(self, db: Session, session: models.Session, next_role: models.Role):
        import json
        import os
        import random
        import asyncio
        import sys

        # Find script path
        if getattr(sys, 'frozen', False):
             script_path = os.path.join(sys._MEIPASS, "backend", "data", "demo_script.json")
        else:
             script_path = os.path.join(os.path.dirname(__file__), "data", "demo_script.json")
        
        try:
            with open(script_path, "r", encoding="utf-8") as f:
                script = json.load(f)
        except Exception as e:
            print(f"Failed to load demo script: {e}")
            return

        # Find all script steps corresponding to next_role.order_index
        role_steps = [s for s in script if s["order"] == next_role.order_index]
        
        if not role_steps:
             print(f"No script found for order {next_role.order_index}")
             return

        # Determine which "turn" this is for the role
        # Count how many AI messages this role has already sent
        role_msg_count = db.query(models.Message).filter(
            models.Message.session_id == session.id,
            models.Message.role_id == next_role.id,
            models.Message.type == 'ai'
        ).count()

        if role_msg_count < len(role_steps):
            step = role_steps[role_msg_count]
        else:
            print(f"No more script steps for role {next_role.name} (Count: {role_msg_count})")
            return
            
        content = step["content"]
        
        print(f"[DEMO] Simulating generation for {next_role.name} (Step {role_msg_count + 1})...")
        
        # Broadcast START
        stream_manager.broadcast("stream_start", {
            "session_id": session.id,
            "role_name": next_role.name,
            "role_avatar": next_role.avatar,
            "role_model": "Demo-Model"
        })
        
        # Simulate Streaming (split content into chunks)
        chunk_size = 5
        for i in range(0, len(content), chunk_size):
            chunk = content[i:i+chunk_size]
            time.sleep(0.05) # Simulate typing speed
            stream_manager.broadcast("stream_chunk", {
                "session_id": session.id,
                "chunk": chunk
            })
            
        # Save Message
        new_msg = models.Message(
            session_id=session.id,
            role_id=next_role.id,
            content=content,
            type='ai'
        )
        db.add(new_msg)
        db.flush()  # 确保消息立即写入数据库
        db.commit()  # 提交事务
        
        # 刷新 session 和 roles，确保下次查询时能看到最新数据
        db.refresh(session)
        session.roles  # 触发关系加载
        
        # 检查循环是否完成 (需求: 6.1, 6.2, 6.4)
        roles = sorted(session.roles, key=lambda r: r.order_index)
        if self._check_loop_completion(db, session, roles):
            print(f"[DEMO] Loop completed for session {session.name}, setting status to stopped")
            session.status = "stopped"
            db.commit()
            # 广播状态变更事件
            stream_manager.broadcast("status_change", {"id": session.id, "status": "stopped"})
        
        # Broadcast END
        stream_manager.broadcast("stream_end", {"session_id": session.id})
        print(f"[DEMO] Finished for {next_role.name}.")
        
        # 立即返回，等待下一次循环检查
        return