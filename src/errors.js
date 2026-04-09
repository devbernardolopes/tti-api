class PerchanceError extends Error {
  constructor(message) {
    super(message);
    this.name = this.constructor.name;
  }
}

class ConnectionError extends PerchanceError {
  constructor(message) {
    super(message);
  }
}

class AuthenticationError extends PerchanceError {
  constructor(message) {
    super(message);
  }
}

class RateLimitError extends PerchanceError {
  constructor(message) {
    super(message);
  }
}

module.exports = {
  PerchanceError,
  ConnectionError,
  AuthenticationError,
  RateLimitError
};