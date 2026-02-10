create database if not exists secure_vault;
use secure_vault;

create table users (
	id int auto_increment primary key,
    username varchar(255) unique not null,
    password_hash varchar(255) not null,
    public_key text not null,
    encrypted_private_key text not null,
    role enum('admin', 'team_lead', 'developer') default 'developer',
    totp_secret varchar(255) default null,
    is_frozen boolean default false,
    created_at timestamp default current_timestamp,
    google_id varchar(255) unique default null
);


create table secrets (
	id int auto_increment primary key,
    owner_id int,
    encrypted_data text not null,
    name varchar(255) default 'Untitled',
    description text,
    is_honeypot boolean default false,
    created_at timestamp default current_timestamp,
    updated_at timestamp default current_timestamp on update current_timestamp,
    last_rotated timestamp default current_timestamp,
    foreign key (owner_id) references users(id) on delete cascade
);



create table shared_secrets (
	id int auto_increment primary key,
    secret_id int not null,
    shared_with int not null,
    encrypted_data text not null,
    shared_at timestamp default current_timestamp,
    foreign key (secret_id) references secrets(id) on delete cascade,
    foreign key (shared_with) references users(id) on delete cascade,
    unique key unique_share (secret_id, shared_with),
	index idx_shared_with (shared_with)
);

create table audit_log (
	id varchar(36) primary key,
    timestamp bigint not null,
    user_id int,
    action varchar(50) not null,
    secret_id int,
    metadata json,
    ip_address varchar(45),
    previous_hash varchar(64) not null,
    hash varchar(64) not null,
	foreign key (user_id) references users(id) on delete set null,
	index idx_timestamp (timestamp),
	index idx_user (user_id),
	index idx_action (action)
);

create table security_policies (
	id int auto_increment primary key,
    min_password_length int default 12,
    rotation_days int default 90,
    session_duration int default 900,
    max_login_attempts int default 5,
    lockout_duration int default 3600,
    updated_at timestamp default current_timestamp on update current_timestamp
);

insert into security_policies (min_password_length,rotation_days,session_duration,max_login_attempts,lockout_duration) VALUES (
  12,90,900,5,00);

create table if not exists blocked_ips (
  id int auto_increment primary key,
  ip_address varchar(45) not null unique,
  reason varchar(255),
  blocked_at timestamp default current_timestamp,
  blocked_until timestamp not null, 
  index idx_ip_until (ip_address, blocked_until)
);

create table if not exists token_abuse_attempts (
  id int auto_increment primary key,
  ip_address varchar(45) not null,
  token_type varchar(20) not null,  
  attempt_time timestamp default current_timestamp,
  index idx_ip_time (ip_address, attempt_time)
);

create table if not exists failed_decryptions (
  id int auto_increment primary key,
  user_id int not null,
  secret_id int,
  ip_address varchar(45),
  attempt_time timestamp default current_timestamp,
  index idx_user_time (user_id, attempt_time),
  index idx_ip (ip_address),
  foreign key (user_id) references users(id) on delete cascade
);



-- TRUNCATE TABLE audit_log;
-- TRUNCATE TABLE shared_secrets;
-- TRUNCATE TABLE secrets;
-- TRUNCATE TABLE users;
-- SET FOREIGN_KEY_CHECKS = 1;



/*
INSERT INTO secrets (owner_id, encrypted_data, name, description, is_honeypot) VALUES
(5, 'fake_encrypted_honeypot_1', 'Production API Keys', 'Critical production secrets', TRUE),
(5, 'fake_encrypted_honeypot_2', 'Database Credentials', 'Master DB passwords', TRUE),
(5, 'fake_encrypted_honeypot_3', 'AWS Root Keys', 'AWS root account access', TRUE),
(5, 'fake_encrypted_honeypot_4', 'SSL Private Keys', 'Production SSL certificates', TRUE),
(5, 'fake_encrypted_honeypot_5', 'Stripe Secret', 'Payment gateway keys', TRUE);
*/


/*
update secrets 
set last_rotated = created_at 
where last_rotated is null;

update secrets 
set last_rotated = DATE_SUB(NOW(), INTERVAL 100 DAY)
where id = 3;*/







SELECT * FROM audit_log 
WHERE action = 'HONEYPOT_TRIGGERED' 
ORDER BY timestamp DESC 
LIMIT 1;