CREATE DATABASE IF NOT EXISTS turf_booking;
USE turf_booking;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'user'
);

CREATE TABLE IF NOT EXISTS turfs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  location VARCHAR(255),
  price_per_hour DECIMAL(10, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  turf_id INT NOT NULL,
  date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'confirmed',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (turf_id) REFERENCES turfs(id)
);

-- Optional: Insert a test admin user and some turfs
-- The password for this admin is 'admin123'
INSERT INTO users (name, email, password, role) 
VALUES ('Admin User', 'admin@turf.com', 'admin123', 'admin');

INSERT INTO users (name, email, password) 
VALUES ('Test User', 'user@turf.com', 'user123'); -- password is 'user123'

INSERT INTO turfs (name, location, price_per_hour) 
VALUES ('Urban Soccer', 'Downtown', 20.00);

INSERT INTO turfs (name, location, price_per_hour) 
VALUES ('Greenfield Cricket', 'Uptown', 25.00);