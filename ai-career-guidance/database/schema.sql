CREATE DATABASE IF NOT EXISTS career_guidance
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE career_guidance;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('student','admin') NOT NULL DEFAULT 'student',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS student_profiles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  education VARCHAR(150) DEFAULT '',
  interests TEXT,
  skills TEXT,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_profile_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS careers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(120) NOT NULL UNIQUE,
  description TEXT NOT NULL,
  required_skills JSON NOT NULL,
  learning_path TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS jobs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  company VARCHAR(150) NOT NULL,
  location VARCHAR(150) DEFAULT 'Not specified',
  description TEXT,
  required_skills JSON NOT NULL,
  apply_url VARCHAR(500) DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS recommendations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  career_id INT NOT NULL,
  match_score DECIMAL(5,2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rec_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_rec_career FOREIGN KEY (career_id) REFERENCES careers(id) ON DELETE CASCADE
);

INSERT IGNORE INTO careers (title, description, required_skills, learning_path) VALUES
('Frontend Developer','Build responsive and accessible user interfaces.','["HTML","CSS","JavaScript","React","Git"]','HTML and CSS → JavaScript → React → APIs → Git and portfolio projects'),
('Backend Developer','Build server-side applications, APIs and database systems.','["JavaScript","Node.js","Express","SQL","REST API"]','Programming fundamentals → Node.js → Express → SQL → API security'),
('Full Stack Developer','Develop both frontend and backend parts of web applications.','["HTML","CSS","JavaScript","React","Node.js","SQL"]','HTML/CSS → JavaScript → React → Node.js/Express → SQL → deploy a project'),
('Data Analyst','Turn data into useful reports and business insights.','["Python","SQL","Excel","Statistics","Power BI"]','Excel → SQL → statistics → Python/pandas → dashboards'),
('UI/UX Designer','Research user needs and design easy-to-use digital products.','["Figma","Wireframing","Prototyping","UI Design","UX Research"]','Design principles → Figma → wireframes → prototypes → usability testing'),
('Java Developer','Create applications using Java and object-oriented programming.','["Java","OOP","SQL","Spring Boot","Git"]','Core Java → OOP → SQL → Spring Boot → testing and projects'),
('Cybersecurity Analyst','Help organizations identify and reduce security risks.','["Networking","Linux","Security Fundamentals","Python","SIEM"]','Networking → Linux → security basics → labs → monitoring fundamentals');

INSERT INTO jobs (title, company, location, description, required_skills, apply_url)
SELECT 'Junior Frontend Developer','Demo Technologies','Chennai','Entry-level role building responsive web interfaces.','["HTML","CSS","JavaScript","React"]','https://example.com/jobs/frontend'
WHERE NOT EXISTS (SELECT 1 FROM jobs WHERE title='Junior Frontend Developer' AND company='Demo Technologies');

INSERT INTO jobs (title, company, location, description, required_skills, apply_url)
SELECT 'Node.js Intern','Sample Software','Remote','Internship working on REST APIs and SQL databases.','["JavaScript","Node.js","Express","SQL"]','https://example.com/jobs/node'
WHERE NOT EXISTS (SELECT 1 FROM jobs WHERE title='Node.js Intern' AND company='Sample Software');

INSERT INTO jobs (title, company, location, description, required_skills, apply_url)
SELECT 'Data Analyst Trainee','Insight Labs','Bengaluru','Entry-level data reporting and dashboard role.','["SQL","Excel","Statistics","Power BI"]','https://example.com/jobs/data'
WHERE NOT EXISTS (SELECT 1 FROM jobs WHERE title='Data Analyst Trainee' AND company='Insight Labs');
