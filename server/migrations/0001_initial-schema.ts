// Type of the helper that runs SQL in a migration
import type { MigrationBuilder } from "node-pg-migrate";

// Runs on "migrate:up": creates all the tables and indexes
export async function up(pgm: MigrationBuilder): Promise<void> {
  // Tables, in the order they are created:
  // - users: accounts. Username and email are unique, email is stored in lowercase.
  // - rooms: coding rooms, with their creator, language, visibility and saved code.
  // - room_members: who is in which room and their role. One row per user per room.
  // - invitations: invites sent by email, with a secret token, a status and an expiry date.
  // - code_comments: comments attached to a line of code (line number above 0).
  // - room_messages: chat messages of each room.
  // - refresh_tokens: hashes of the login tokens, so a session can be ended.
  // - password_reset_tokens: hashes of the codes sent in "forgot password" links.
  // ON DELETE CASCADE removes the related rows when a room or user is deleted.
  // The indexes at the end make common searches faster. The last one also keeps
  // room names unique, ignoring upper/lower case.
  pgm.sql(`

    CREATE TABLE users (
      id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      username VARCHAR(50) NOT NULL UNIQUE,
      email VARCHAR(255) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      CONSTRAINT users_email_lowercase
        CHECK (email = LOWER(email))
    );


    CREATE TABLE rooms (
      id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      created_by INTEGER NOT NULL REFERENCES users(id),
      name VARCHAR(100) NOT NULL,
      description TEXT,
      main_language VARCHAR(50) NOT NULL DEFAULT 'javascript',
      visibility VARCHAR(10) NOT NULL DEFAULT 'private',
      code TEXT NOT NULL DEFAULT 'console.log("Hello, World!");',
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      CONSTRAINT rooms_visibility_check
        CHECK (visibility IN ('public', 'private'))
    );


    CREATE TABLE room_members (
      id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      room_id INTEGER NOT NULL
        REFERENCES rooms(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,
      role VARCHAR(10) NOT NULL,
      joined_at TIMESTAMP NOT NULL DEFAULT NOW(),
      CONSTRAINT room_members_role_check
        CHECK (role IN ('owner', 'editor','guest')),
      CONSTRAINT room_members_unique_user
        UNIQUE (room_id, user_id)
    );


    CREATE TABLE invitations (
      id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      room_id INTEGER NOT NULL
        REFERENCES rooms(id) ON DELETE CASCADE,
      invited_by INTEGER NOT NULL REFERENCES users(id),
      invitee_email VARCHAR(255) NOT NULL,
      invited_role VARCHAR(10) NOT NULL,
      token VARCHAR(64) NOT NULL UNIQUE,
      status VARCHAR(10) NOT NULL DEFAULT 'pending',
      expires_at TIMESTAMP NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      CONSTRAINT invitations_role_check
        CHECK (invited_role IN ('editor','guest')),
      CONSTRAINT invitations_status_check
        CHECK (status IN ('pending', 'accepted', 'declined', 'expired')),
      CONSTRAINT invitations_email_lowercase
        CHECK (invitee_email = LOWER(invitee_email))
    );


    CREATE TABLE code_comments (
      id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      room_id INTEGER NOT NULL
        REFERENCES rooms(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id),
      line_number INTEGER NOT NULL,
      comment_text TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      CONSTRAINT code_comments_line_check
        CHECK (line_number > 0)
    );


    CREATE TABLE room_messages (
      id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      room_id INTEGER NOT NULL
        REFERENCES rooms(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id),
      message TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );


    CREATE TABLE refresh_tokens (
      id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      user_id INTEGER NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,
      token_hash VARCHAR(64) NOT NULL UNIQUE,
      expires_at TIMESTAMP NOT NULL,
      revoked_at TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE password_reset_tokens (
      id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      user_id INTEGER NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,
      token_hash VARCHAR(64) NOT NULL UNIQUE,
      expires_at TIMESTAMP NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );


    CREATE INDEX idx_rooms_created_by
      ON rooms(created_by);

    CREATE INDEX idx_room_members_user_id
      ON room_members(user_id);

    CREATE INDEX idx_invitations_room_email
      ON invitations(room_id, invitee_email);

    CREATE INDEX idx_code_comments_room_id
      ON code_comments(room_id);

    CREATE INDEX idx_room_messages_room_created
      ON room_messages(room_id, created_at);

    CREATE INDEX idx_refresh_tokens_user_id
      ON refresh_tokens(user_id);

    CREATE INDEX idx_password_reset_tokens_user_id
      ON password_reset_tokens(user_id);

    CREATE UNIQUE INDEX rooms_name_unique
      ON rooms(LOWER(name));
  `);
}

// Runs on "migrate:down": undoes everything done by up
export async function down(pgm: MigrationBuilder): Promise<void> {
  // Drops the tables in reverse order, so no table is removed while another needs it
  pgm.sql(`
    DROP TABLE IF EXISTS password_reset_tokens;
    DROP TABLE IF EXISTS refresh_tokens;
    DROP TABLE IF EXISTS room_messages;
    DROP TABLE IF EXISTS code_comments;
    DROP TABLE IF EXISTS invitations;
    DROP TABLE IF EXISTS room_members;
    DROP TABLE IF EXISTS rooms;
    DROP TABLE IF EXISTS users;
  `);
}
