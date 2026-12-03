-- Petmall: Pet Social Networking tables (phase 2). users/otps/refresh_tokens schema.sql me hain.
-- Re-run safe (IF NOT EXISTS / INSERT IGNORE).
USE petmall;

-- ===== 1. Account: profile, privacy, verification =====


CREATE TABLE IF NOT EXISTS user_profiles (
  user_id BIGINT UNSIGNED PRIMARY KEY,
  username VARCHAR(30) NOT NULL UNIQUE,              -- profile URL: petmall.com/<username>
  profile_photo_url VARCHAR(500) NULL,
  cover_photo_url VARCHAR(500) NULL,
  bio VARCHAR(300) NULL,
  city VARCHAR(100) NULL,
  date_of_birth DATE NULL,                           -- age eligibility / minor safety
  is_private TINYINT(1) NOT NULL DEFAULT 0,          -- private profile => follow requests
  is_verified TINYINT(1) NOT NULL DEFAULT 0,
  nearby_opt_in TINYINT(1) NOT NULL DEFAULT 0,       -- "Discover nearby pets" opt-in
  location_visibility ENUM('everyone','followers','nobody') NOT NULL DEFAULT 'followers',
  latitude DECIMAL(9,6) NULL,
  longitude DECIMAL(9,6) NULL,
  who_can_message ENUM('everyone','followers','nobody') NOT NULL DEFAULT 'everyone',
  deletion_requested_at DATETIME NULL,               -- account deletion
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_city (city),
  CONSTRAINT fk_prof_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS verification_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  pet_id BIGINT UNSIGNED NULL,                       -- NULL => user verification, else pet badge
  document_url VARCHAR(500) NULL,
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  reviewed_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_status (status),
  CONSTRAINT fk_vr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_vr_admin FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;


-- ===== 2. Pets =====
CREATE TABLE IF NOT EXISTS pet_types (
  id SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS breeds (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pet_type_id SMALLINT UNSIGNED NOT NULL,
  name VARCHAR(100) NOT NULL,
  UNIQUE KEY uq_type_breed (pet_type_id, name),
  CONSTRAINT fk_breed_type FOREIGN KEY (pet_type_id) REFERENCES pet_types(id) ON DELETE CASCADE
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS pets (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id BIGINT UNSIGNED NOT NULL,                 -- ek account ke multiple pets
  name VARCHAR(80) NOT NULL,
  pet_type_id SMALLINT UNSIGNED NOT NULL,
  breed_id INT UNSIGNED NULL,
  gender ENUM('male','female','unknown') NOT NULL DEFAULT 'unknown',
  date_of_birth DATE NULL,                           -- age isse calculate hoti hai
  bio VARCHAR(300) NULL,
  profile_photo_url VARCHAR(500) NULL,
  cover_photo_url VARCHAR(500) NULL,
  is_verified TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  INDEX idx_owner (owner_id),
  INDEX idx_name (name),
  INDEX idx_type_breed (pet_type_id, breed_id),
  CONSTRAINT fk_pet_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_pet_type FOREIGN KEY (pet_type_id) REFERENCES pet_types(id),
  CONSTRAINT fk_pet_breed FOREIGN KEY (breed_id) REFERENCES breeds(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pet_gallery (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pet_id BIGINT UNSIGNED NOT NULL,
  media_type ENUM('image','video') NOT NULL DEFAULT 'image',
  media_url VARCHAR(500) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_pet (pet_id),
  CONSTRAINT fk_gal_pet FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE
) ENGINE=InnoDB;


-- ===== 10. Groups (posts se pehle, kyunki posts.group_id isse judta hai) =====
CREATE TABLE IF NOT EXISTS community_groups (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  description VARCHAR(500) NULL,
  cover_url VARCHAR(500) NULL,
  privacy ENUM('public','private') NOT NULL DEFAULT 'public',
  group_type ENUM('general','breed','location') NOT NULL DEFAULT 'general',
  pet_type_id SMALLINT UNSIGNED NULL,
  breed_id INT UNSIGNED NULL,                        -- breed based group
  country CHAR(2) NULL,                              -- location based group
  city VARCHAR(100) NULL,
  rules TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  INDEX idx_name (name),
  INDEX idx_type (group_type, breed_id, country, city),
  CONSTRAINT fk_grp_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_grp_breed FOREIGN KEY (breed_id) REFERENCES breeds(id) ON DELETE SET NULL,
  CONSTRAINT fk_grp_ptype FOREIGN KEY (pet_type_id) REFERENCES pet_types(id) ON DELETE SET NULL
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS group_members (
  group_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  role ENUM('admin','moderator','member') NOT NULL DEFAULT 'member',
  status ENUM('active','pending','banned') NOT NULL DEFAULT 'active',   -- pending = private group join request
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (group_id, user_id),
  INDEX idx_user (user_id),
  CONSTRAINT fk_gm_group FOREIGN KEY (group_id) REFERENCES community_groups(id) ON DELETE CASCADE,
  CONSTRAINT fk_gm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;


-- ===== 3 + 4. Posts & Reels (ek hi table, type se alag) + Group posts =====
CREATE TABLE IF NOT EXISTS posts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  pet_id BIGINT UNSIGNED NULL,                       -- kis pet ki taraf se post
  group_id BIGINT UNSIGNED NULL,                     -- group post ho to
  type ENUM('post','reel') NOT NULL DEFAULT 'post',
  caption VARCHAR(2200) NULL,
  location_name VARCHAR(150) NULL,
  latitude DECIMAL(9,6) NULL,
  longitude DECIMAL(9,6) NULL,
  comments_enabled TINYINT(1) NOT NULL DEFAULT 1,
  is_announcement TINYINT(1) NOT NULL DEFAULT 0,     -- group announcement
  status ENUM('active','removed') NOT NULL DEFAULT 'active',
  like_count INT UNSIGNED NOT NULL DEFAULT 0,
  comment_count INT UNSIGNED NOT NULL DEFAULT 0,
  share_count INT UNSIGNED NOT NULL DEFAULT 0,
  view_count INT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  INDEX idx_user_created (user_id, created_at),
  INDEX idx_feed (type, status, created_at),
  INDEX idx_trending (type, like_count, created_at),
  INDEX idx_group (group_id, created_at),
  INDEX idx_pet (pet_id),
  CONSTRAINT fk_post_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_post_pet FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE SET NULL,
  CONSTRAINT fk_post_group FOREIGN KEY (group_id) REFERENCES community_groups(id) ON DELETE CASCADE
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS post_media (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  post_id BIGINT UNSIGNED NOT NULL,
  media_type ENUM('image','video') NOT NULL,
  media_url VARCHAR(500) NOT NULL,
  thumbnail_url VARCHAR(500) NULL,
  duration_seconds SMALLINT UNSIGNED NULL,           -- reels / video
  position TINYINT UNSIGNED NOT NULL DEFAULT 0,      -- multiple photos ka order
  INDEX idx_post (post_id, position),
  CONSTRAINT fk_pm_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS hashtags (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tag VARCHAR(60) NOT NULL UNIQUE
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS post_hashtags (
  post_id BIGINT UNSIGNED NOT NULL,
  hashtag_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (post_id, hashtag_id),
  INDEX idx_hashtag (hashtag_id),
  CONSTRAINT fk_ph_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  CONSTRAINT fk_ph_tag FOREIGN KEY (hashtag_id) REFERENCES hashtags(id) ON DELETE CASCADE
) ENGINE=InnoDB;


-- ===== 3 + 7. Likes, Comments, Save, Hide, Share =====
CREATE TABLE IF NOT EXISTS post_likes (
  post_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (post_id, user_id),
  INDEX idx_user (user_id),
  CONSTRAINT fk_pl_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  CONSTRAINT fk_pl_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS comments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  post_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  parent_id BIGINT UNSIGNED NULL,                    -- reply to comment
  body VARCHAR(1000) NOT NULL,
  is_pinned TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  edited_at DATETIME NULL,
  deleted_at DATETIME NULL,
  INDEX idx_post (post_id, created_at),
  INDEX idx_parent (parent_id),
  INDEX idx_user (user_id),
  CONSTRAINT fk_c_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  CONSTRAINT fk_c_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_c_parent FOREIGN KEY (parent_id) REFERENCES comments(id) ON DELETE CASCADE
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS saved_posts (
  user_id BIGINT UNSIGNED NOT NULL,
  post_id BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, post_id),
  INDEX idx_post (post_id),
  CONSTRAINT fk_sp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sp_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS hidden_posts (
  user_id BIGINT UNSIGNED NOT NULL,
  post_id BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, post_id),
  CONSTRAINT fk_hp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_hp_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS post_shares (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  post_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_post (post_id),
  CONSTRAINT fk_ps_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  CONSTRAINT fk_ps_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;


-- ===== 5. Stories (24 ghante) =====
CREATE TABLE IF NOT EXISTS stories (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  pet_id BIGINT UNSIGNED NULL,
  media_type ENUM('image','video') NOT NULL,
  media_url VARCHAR(500) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,                      -- created_at + 24h
  deleted_at DATETIME NULL,
  INDEX idx_user_exp (user_id, expires_at),
  INDEX idx_exp (expires_at),
  CONSTRAINT fk_st_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_st_pet FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE SET NULL
) ENGINE=InnoDB;


-- ===== 6. Follow system =====
CREATE TABLE IF NOT EXISTS follows (
  follower_id BIGINT UNSIGNED NOT NULL,
  following_id BIGINT UNSIGNED NOT NULL,
  status ENUM('accepted','pending') NOT NULL DEFAULT 'accepted',   -- pending = private profile request
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (follower_id, following_id),
  INDEX idx_following (following_id, status),
  CONSTRAINT fk_f_follower FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_f_following FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS pet_follows (       -- pet account follow (reels se bhi)
  user_id BIGINT UNSIGNED NOT NULL,
  pet_id BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, pet_id),
  INDEX idx_pet (pet_id),
  CONSTRAINT fk_pf_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_pf_pet FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE
) ENGINE=InnoDB;


-- ===== 12. Safety =====
CREATE TABLE IF NOT EXISTS blocks (
  blocker_id BIGINT UNSIGNED NOT NULL,
  blocked_id BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (blocker_id, blocked_id),
  INDEX idx_blocked (blocked_id),
  CONSTRAINT fk_b_blocker FOREIGN KEY (blocker_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_b_blocked FOREIGN KEY (blocked_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS reports (           -- post / comment / user / group / chat sab ki report
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reporter_id BIGINT UNSIGNED NOT NULL,
  target_type ENUM('post','comment','user','group','conversation') NOT NULL,
  target_id BIGINT UNSIGNED NOT NULL,
  reason VARCHAR(60) NOT NULL,
  details VARCHAR(500) NULL,
  status ENUM('open','reviewed','action_taken','dismissed') NOT NULL DEFAULT 'open',
  reviewed_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_target (target_type, target_id),
  INDEX idx_status (status, created_at),
  CONSTRAINT fk_r_reporter FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_r_admin FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;


-- ===== 9. Notifications =====
CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,                  -- jisko notification milega
  actor_id BIGINT UNSIGNED NULL,                     -- jisne action kiya
  type ENUM('follow','follow_request','like','comment','reply','group_join_request','message') NOT NULL,
  post_id BIGINT UNSIGNED NULL,
  comment_id BIGINT UNSIGNED NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_read (user_id, is_read, created_at),
  CONSTRAINT fk_n_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_n_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_n_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  CONSTRAINT fk_n_comment FOREIGN KEY (comment_id) REFERENCES comments(id) ON DELETE CASCADE
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS device_tokens (     -- push notifications
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  token VARCHAR(255) NOT NULL UNIQUE,
  platform ENUM('android','ios','web') NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user (user_id),
  CONSTRAINT fk_dt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;


-- ===== 11. Chat (1-to-1) =====
CREATE TABLE IF NOT EXISTS conversations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_a BIGINT UNSIGNED NOT NULL,                   -- hamesha chhoti id
  user_b BIGINT UNSIGNED NOT NULL,                   -- hamesha badi id
  initiated_by BIGINT UNSIGNED NOT NULL,
  status ENUM('accepted','requested','rejected') NOT NULL DEFAULT 'requested',   -- message request inbox
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_message_at DATETIME NULL,
  UNIQUE KEY uq_pair (user_a, user_b),
  INDEX idx_b (user_b),
  CONSTRAINT fk_cv_a FOREIGN KEY (user_a) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_cv_b FOREIGN KEY (user_b) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_cv_init FOREIGN KEY (initiated_by) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS messages (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  conversation_id BIGINT UNSIGNED NOT NULL,
  sender_id BIGINT UNSIGNED NOT NULL,
  type ENUM('text','image','video','pet_profile','post') NOT NULL DEFAULT 'text',
  body VARCHAR(2000) NULL,
  media_url VARCHAR(500) NULL,
  shared_pet_id BIGINT UNSIGNED NULL,
  shared_post_id BIGINT UNSIGNED NULL,
  read_at DATETIME NULL,                             -- message read status
  deleted_by_sender TINYINT(1) NOT NULL DEFAULT 0,
  deleted_by_receiver TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_conv (conversation_id, id),
  CONSTRAINT fk_m_conv FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  CONSTRAINT fk_m_sender FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_m_pet FOREIGN KEY (shared_pet_id) REFERENCES pets(id) ON DELETE SET NULL,
  CONSTRAINT fk_m_post FOREIGN KEY (shared_post_id) REFERENCES posts(id) ON DELETE SET NULL
) ENGINE=InnoDB;


-- ===== 8. Search history =====
CREATE TABLE IF NOT EXISTS recent_searches (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  query VARCHAR(100) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user (user_id, created_at),
  CONSTRAINT fk_rs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;


-- ===== 13. Help & Support =====
CREATE TABLE IF NOT EXISTS support_tickets (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  subject VARCHAR(150) NOT NULL,
  message VARCHAR(2000) NOT NULL,
  status ENUM('open','in_progress','closed') NOT NULL DEFAULT 'open',
  admin_reply VARCHAR(2000) NULL,
  replied_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_status (status, created_at),
  CONSTRAINT fk_t_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_t_admin FOREIGN KEY (replied_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;


-- ===== Master data: pet types + common breeds =====
INSERT IGNORE INTO pet_types (name) VALUES
 ('Dog'),('Cat'),('Bird'),('Rabbit'),('Hamster'),('Guinea Pig'),('Fish'),('Turtle'),('Horse'),('Other');


INSERT IGNORE INTO breeds (pet_type_id, name)


SELECT t.id, b.name FROM pet_types t JOIN (
  SELECT 'Dog' tp,'Labrador Retriever' name UNION ALL SELECT 'Dog','Golden Retriever' UNION ALL SELECT 'Dog','German Shepherd'
  UNION ALL SELECT 'Dog','Pug' UNION ALL SELECT 'Dog','Beagle' UNION ALL SELECT 'Dog','Indian Pariah' UNION ALL SELECT 'Dog','Husky'
  UNION ALL SELECT 'Dog','Shih Tzu' UNION ALL SELECT 'Dog','Rottweiler' UNION ALL SELECT 'Dog','Mixed / Other'
  UNION ALL SELECT 'Cat','Persian' UNION ALL SELECT 'Cat','Siamese' UNION ALL SELECT 'Cat','Maine Coon'
  UNION ALL SELECT 'Cat','British Shorthair' UNION ALL SELECT 'Cat','Indian Domestic' UNION ALL SELECT 'Cat','Mixed / Other'
  UNION ALL SELECT 'Bird','Parrot' UNION ALL SELECT 'Bird','Budgie' UNION ALL SELECT 'Bird','Cockatiel'
  UNION ALL SELECT 'Rabbit','Mixed / Other'
) b ON b.tp = t.name;
