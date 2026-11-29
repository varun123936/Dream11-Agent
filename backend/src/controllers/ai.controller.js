const chatService = require('../services/chat.service');

async function chat(req, res, next) {
  try {
    const { match_id: matchId, conversation_id: conversationId, message, history = [] } = req.body;
    if (!Number.isInteger(matchId) || matchId < 1 ||
        typeof conversationId !== 'string' || !conversationId.trim() ||
        typeof message !== 'string' || !message.trim() ||
        !Array.isArray(history)) {
      return res.status(400).json({
        success: false,
        message: 'A valid match_id, conversation_id, message and history are required',
        data: null
      });
    }

    const data = await chatService.askMatchAssistant({
      matchId,
      conversationId,
      message: message.trim(),
      history
    });
    res.json({ success: true, message: 'Chat response generated successfully', data });
  } catch (error) {
    next(error);
  }
}

module.exports = { chat };
