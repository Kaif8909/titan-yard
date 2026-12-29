ALTER TABLE staff_users MODIFY role ENUM('owner','staff','manager','reception') NOT NULL;

-- statement
UPDATE staff_users SET role = 'reception' WHERE role = 'staff';

-- statement
ALTER TABLE staff_users MODIFY role ENUM('owner','manager','reception') NOT NULL;

-- statement
CREATE TABLE IF NOT EXISTS login_limits (
    bucket CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    attempts INT UNSIGNED NOT NULL,
    expires_at DATETIME NOT NULL,
    INDEX login_limits_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
