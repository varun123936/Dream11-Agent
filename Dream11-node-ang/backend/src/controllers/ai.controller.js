const chatService = require('../services/chat.service');

function isValidHistory(history) {
  return Array.isArray(history) &&
    history.length <= 12 &&
    history.every(item =>
      item &&
      ['user', 'assistant'].includes(item.role) &&
      typeof item.content === 'string' &&
      item.content.trim().length > 0 &&
      item.content.length <= 3000
    );
}

async function chat(req, res, next) {
  const { match_id: matchId, conversation_id: conversationId, message, history = [] } = req.body || {};
  if (!Number.isInteger(matchId) || matchId < 1 ||
      typeof conversationId !== 'string' || !conversationId.trim() || conversationId.length > 100 ||
      typeof message !== 'string' || !message.trim() || message.length > 1000 ||
      !isValidHistory(history)) {
    return res.status(400).json({
      success: false,
      message: 'A valid match_id, conversation_id, message and history are required',
      data: null
    });
  }

  try {
    const data = await chatService.answerChat({
      match_id: matchId,
      conversation_id: conversationId,
      message: message.trim(),
      history
    });
    res.json({ success: true, message: 'Chat response generated successfully', data });
  } catch (error) {
    next(error);
  }
}

module.exports = { chat };
