/**
 * Logging utility
 * Production-grade logging for all services
 */

class Logger {
  constructor() {
    this.isDev = process.env.NODE_ENV !== "production";
  }

  _formatLog(level, message, data = {}) {
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      level,
      message,
      ...data,
    };

    if (this.isDev) {
      console.log(JSON.stringify(logEntry, null, 2));
    } else {
      console.log(JSON.stringify(logEntry));
    }
  }

  info(message, data) {
    this._formatLog("INFO", message, data);
  }

  error(message, data) {
    this._formatLog("ERROR", message, data);
  }

  warn(message, data) {
    this._formatLog("WARN", message, data);
  }

  debug(message, data) {
    if (this.isDev) {
      this._formatLog("DEBUG", message, data);
    }
  }
}

export const logger = new Logger();
