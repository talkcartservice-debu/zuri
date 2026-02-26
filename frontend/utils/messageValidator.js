const MIN_MESSAGE_LENGTH = 1;
const MAX_MESSAGE_LENGTH = 5000;

const DANGEROUS_PATTERNS = [
  /<script[^>]*>[\s\S]*?<\/script>/gi,
  /<iframe[^>]*>[\s\S]*?<\/iframe>/gi,
  /javascript:/gi,
  /on\w+\s*=/gi,
  /<object[^>]*>[\s\S]*?<\/object>/gi,
  /<embed[^>]*>/gi,
];

class MessageValidator {
  validateMessage(message) {
    if (!message || typeof message !== 'string') {
      return {
        isValid: false,
        error: 'Message must be a string'
      };
    }

    const trimmedMessage = message.trim();

    if (trimmedMessage.length < MIN_MESSAGE_LENGTH) {
      return {
        isValid: false,
        error: 'Message cannot be empty'
      };
    }

    if (trimmedMessage.length > MAX_MESSAGE_LENGTH) {
      return {
        isValid: false,
        error: `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters. Current: ${trimmedMessage.length}`
      };
    }

    if (this.containsDangerousContent(trimmedMessage)) {
      return {
        isValid: false,
        error: 'Message contains potentially dangerous content'
      };
    }

    return {
      isValid: true,
      message: trimmedMessage
    };
  }

  containsDangerousContent(message) {
    return DANGEROUS_PATTERNS.some(pattern => pattern.test(message));
  }

  sanitizeMessage(message) {
    if (typeof message !== 'string') return '';

    let sanitized = message;

    DANGEROUS_PATTERNS.forEach(pattern => {
      sanitized = sanitized.replace(pattern, '');
    });

    return sanitized.trim();
  }

  validateRecipient(recipientId) {
    if (!recipientId || typeof recipientId !== 'string') {
      return {
        isValid: false,
        error: 'Invalid recipient ID'
      };
    }

    if (recipientId.trim().length === 0) {
      return {
        isValid: false,
        error: 'Recipient ID cannot be empty'
      };
    }

    return {
      isValid: true,
      recipientId: recipientId.trim()
    };
  }

  validateSenderId(senderId) {
    if (!senderId || typeof senderId !== 'string') {
      return {
        isValid: false,
        error: 'Invalid sender ID'
      };
    }

    if (senderId.trim().length === 0) {
      return {
        isValid: false,
        error: 'Sender ID cannot be empty'
      };
    }

    return {
      isValid: true,
      senderId: senderId.trim()
    };
  }

  validateMessageData(senderId, recipientId, message) {
    const senderValidation = this.validateSenderId(senderId);
    if (!senderValidation.isValid) {
      return senderValidation;
    }

    const recipientValidation = this.validateRecipient(recipientId);
    if (!recipientValidation.isValid) {
      return recipientValidation;
    }

    if (senderId === recipientId) {
      return {
        isValid: false,
        error: 'Cannot send message to yourself'
      };
    }

    const messageValidation = this.validateMessage(message);
    if (!messageValidation.isValid) {
      return messageValidation;
    }

    return {
      isValid: true,
      data: {
        senderId: senderValidation.senderId,
        recipientId: recipientValidation.recipientId,
        message: messageValidation.message
      }
    };
  }
}

export default new MessageValidator();
