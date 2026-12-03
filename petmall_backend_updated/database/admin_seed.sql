-- Superadmin: email admin@petmall.com | password Admin@12345  (login ke baad badal lena)

USE petmall;

INSERT INTO users (first_name,last_name,email,country,password_hash,role,status,is_email_verified,referral_code)
SELECT 'Super','Admin','admin@gmail.com','IN','$2a$12$ursdfcfFmsqeIquxGwqF5eZvaRt.bfIpZlJMey9SXohooc.T67RzK','superadmin','active',1,'SUPERADM'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email='admin@petmall.com');
