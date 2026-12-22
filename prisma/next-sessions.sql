CREATE TABLE IF NOT EXISTS next_sessions (
  token_hash CHAR(64) PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  last_activity DATETIME(3) NOT NULL,
  KEY next_sessions_expires_at_idx (expires_at),
  KEY next_sessions_user_id_idx (user_id),
  CONSTRAINT next_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;
