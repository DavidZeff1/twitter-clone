-- ============================================
-- TWITTER CLONE DATABASE SCHEMA
-- ============================================

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ============================================
-- ENUMS
-- ============================================

CREATE TYPE notification_type AS ENUM (
    'like', 'retweet', 'reply', 'follow', 'mention', 'quote', 'dm'
);

-- ============================================
-- USERS TABLE
-- ============================================

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(30) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    display_name VARCHAR(50) NOT NULL,
    bio VARCHAR(160),
    location VARCHAR(100),
    website VARCHAR(100),
    avatar_url VARCHAR(500),
    banner_url VARCHAR(500),
    follower_count INTEGER DEFAULT 0,
    following_count INTEGER DEFAULT 0,
    tweet_count INTEGER DEFAULT 0,
    is_verified BOOLEAN DEFAULT FALSE,
    is_celebrity BOOLEAN DEFAULT FALSE,
    is_private BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_created_at ON users(created_at DESC);
CREATE INDEX idx_users_follower_count ON users(follower_count DESC);

-- ============================================
-- TWEETS TABLE
-- ============================================

CREATE TABLE tweets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content VARCHAR(280) NOT NULL,
    reply_to_id UUID REFERENCES tweets(id) ON DELETE SET NULL,
    quote_tweet_id UUID REFERENCES tweets(id) ON DELETE SET NULL,
    like_count INTEGER DEFAULT 0,
    retweet_count INTEGER DEFAULT 0,
    reply_count INTEGER DEFAULT 0,
    quote_count INTEGER DEFAULT 0,
    view_count INTEGER DEFAULT 0,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    -- Denormalized user data for fast reads
    author_username VARCHAR(30) NOT NULL,
    author_display_name VARCHAR(50) NOT NULL,
    author_avatar_url VARCHAR(500)
);

CREATE INDEX idx_tweets_user_id ON tweets(user_id);
CREATE INDEX idx_tweets_created_at ON tweets(created_at DESC);
CREATE INDEX idx_tweets_reply_to ON tweets(reply_to_id) WHERE reply_to_id IS NOT NULL;
CREATE INDEX idx_tweets_user_created ON tweets(user_id, created_at DESC);

-- ============================================
-- FOLLOWS TABLE
-- ============================================

CREATE TABLE follows (
    follower_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    following_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (follower_id, following_id)
);

CREATE INDEX idx_follows_follower ON follows(follower_id);
CREATE INDEX idx_follows_following ON follows(following_id);

-- ============================================
-- LIKES TABLE
-- ============================================

CREATE TABLE likes (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tweet_id UUID NOT NULL REFERENCES tweets(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (user_id, tweet_id)
);

CREATE INDEX idx_likes_tweet ON likes(tweet_id);
CREATE INDEX idx_likes_user ON likes(user_id);

-- ============================================
-- RETWEETS TABLE
-- ============================================

CREATE TABLE retweets (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tweet_id UUID NOT NULL REFERENCES tweets(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (user_id, tweet_id)
);

CREATE INDEX idx_retweets_tweet ON retweets(tweet_id);
CREATE INDEX idx_retweets_user ON retweets(user_id);

-- ============================================
-- BOOKMARKS TABLE
-- ============================================

CREATE TABLE bookmarks (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tweet_id UUID NOT NULL REFERENCES tweets(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (user_id, tweet_id)
);

CREATE INDEX idx_bookmarks_user ON bookmarks(user_id, created_at DESC);

-- ============================================
-- HASHTAGS & MENTIONS
-- ============================================

CREATE TABLE hashtags (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tag VARCHAR(100) UNIQUE NOT NULL,
    tweet_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE tweet_hashtags (
    tweet_id UUID NOT NULL REFERENCES tweets(id) ON DELETE CASCADE,
    hashtag_id UUID NOT NULL REFERENCES hashtags(id) ON DELETE CASCADE,
    PRIMARY KEY (tweet_id, hashtag_id)
);

CREATE TABLE mentions (
    tweet_id UUID NOT NULL REFERENCES tweets(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (tweet_id, user_id)
);

-- ============================================
-- MEDIA TABLE
-- ============================================

CREATE TABLE media (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tweet_id UUID REFERENCES tweets(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    url VARCHAR(500) NOT NULL,
    media_type VARCHAR(20) NOT NULL, -- 'image', 'video', 'gif'
    width INTEGER,
    height INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_media_tweet ON media(tweet_id);

-- ============================================
-- DIRECT MESSAGES
-- ============================================

CREATE TABLE conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE conversation_participants (
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    last_read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (conversation_id, user_id)
);

CREATE INDEX idx_conv_participants_user ON conversation_participants(user_id);

CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content VARCHAR(1000) NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_messages_conversation ON messages(conversation_id, created_at DESC);
CREATE INDEX idx_messages_sender ON messages(sender_id);

-- ============================================
-- NOTIFICATIONS TABLE
-- ============================================

CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    actor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type notification_type NOT NULL,
    tweet_id UUID REFERENCES tweets(id) ON DELETE CASCADE,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications(user_id, created_at DESC);
CREATE INDEX idx_notifications_unread ON notifications(user_id, is_read) WHERE is_read = FALSE;

-- ============================================
-- BLOCKS & MUTES
-- ============================================

CREATE TABLE blocks (
    blocker_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    blocked_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (blocker_id, blocked_id)
);

CREATE TABLE mutes (
    muter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    muted_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (muter_id, muted_id)
);

-- ============================================
-- SESSIONS TABLE (for refresh tokens)
-- ============================================

CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token_hash VARCHAR(255) NOT NULL,
    user_agent VARCHAR(500),
    ip_address INET,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);

-- ============================================
-- TRIGGERS: Auto-update follower counts
-- ============================================

CREATE OR REPLACE FUNCTION update_follower_counts()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE users SET follower_count = follower_count + 1 WHERE id = NEW.following_id;
        UPDATE users SET following_count = following_count + 1 WHERE id = NEW.follower_id;
        -- Check celebrity threshold
        UPDATE users SET is_celebrity = TRUE WHERE id = NEW.following_id AND follower_count >= 100000;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE users SET follower_count = GREATEST(follower_count - 1, 0) WHERE id = OLD.following_id;
        UPDATE users SET following_count = GREATEST(following_count - 1, 0) WHERE id = OLD.follower_id;
        UPDATE users SET is_celebrity = FALSE WHERE id = OLD.following_id AND follower_count < 100000;
        RETURN OLD;
    END IF;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_follower_counts
AFTER INSERT OR DELETE ON follows
FOR EACH ROW EXECUTE FUNCTION update_follower_counts();

-- ============================================
-- TRIGGERS: Auto-update tweet counts
-- ============================================

CREATE OR REPLACE FUNCTION update_tweet_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE users SET tweet_count = tweet_count + 1 WHERE id = NEW.user_id;
        IF NEW.reply_to_id IS NOT NULL THEN
            UPDATE tweets SET reply_count = reply_count + 1 WHERE id = NEW.reply_to_id;
        END IF;
        IF NEW.quote_tweet_id IS NOT NULL THEN
            UPDATE tweets SET quote_count = quote_count + 1 WHERE id = NEW.quote_tweet_id;
        END IF;
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' AND NEW.is_deleted = TRUE AND OLD.is_deleted = FALSE THEN
        UPDATE users SET tweet_count = GREATEST(tweet_count - 1, 0) WHERE id = NEW.user_id;
        RETURN NEW;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_tweet_count
AFTER INSERT OR UPDATE ON tweets
FOR EACH ROW EXECUTE FUNCTION update_tweet_count();

-- ============================================
-- TRIGGERS: Auto-update like counts
-- ============================================

CREATE OR REPLACE FUNCTION update_like_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE tweets SET like_count = like_count + 1 WHERE id = NEW.tweet_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE tweets SET like_count = GREATEST(like_count - 1, 0) WHERE id = OLD.tweet_id;
        RETURN OLD;
    END IF;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_like_count
AFTER INSERT OR DELETE ON likes
FOR EACH ROW EXECUTE FUNCTION update_like_count();

-- ============================================
-- TRIGGERS: Auto-update retweet counts
-- ============================================

CREATE OR REPLACE FUNCTION update_retweet_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE tweets SET retweet_count = retweet_count + 1 WHERE id = NEW.tweet_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE tweets SET retweet_count = GREATEST(retweet_count - 1, 0) WHERE id = OLD.tweet_id;
        RETURN OLD;
    END IF;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_retweet_count
AFTER INSERT OR DELETE ON retweets
FOR EACH ROW EXECUTE FUNCTION update_retweet_count();

-- ============================================
-- HELPER FUNCTIONS
-- ============================================

-- Get follower IDs for a user (used by fan-out worker)
CREATE OR REPLACE FUNCTION get_follower_ids(target_user_id UUID, batch_limit INTEGER DEFAULT 1000, batch_offset INTEGER DEFAULT 0)
RETURNS TABLE(follower_id UUID) AS $$
BEGIN
    RETURN QUERY
    SELECT f.follower_id
    FROM follows f
    WHERE f.following_id = target_user_id
    ORDER BY f.created_at
    LIMIT batch_limit
    OFFSET batch_offset;
END;
$$ LANGUAGE plpgsql;

-- Check if user A follows user B
CREATE OR REPLACE FUNCTION is_following(follower UUID, following UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (SELECT 1 FROM follows WHERE follower_id = follower AND following_id = following);
END;
$$ LANGUAGE plpgsql;

-- Get celebrities that a user follows
CREATE OR REPLACE FUNCTION get_following_celebrities(target_user_id UUID)
RETURNS TABLE(celebrity_id UUID) AS $$
BEGIN
    RETURN QUERY
    SELECT u.id
    FROM follows f
    JOIN users u ON f.following_id = u.id
    WHERE f.follower_id = target_user_id AND u.is_celebrity = TRUE;
END;
$$ LANGUAGE plpgsql;

-- Update conversation timestamp when new message arrives
CREATE OR REPLACE FUNCTION update_conversation_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE conversations SET updated_at = NOW() WHERE id = NEW.conversation_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_conversation_timestamp
AFTER INSERT ON messages
FOR EACH ROW EXECUTE FUNCTION update_conversation_timestamp();

-- ============================================
-- DEV SEED DATA (optional, remove in production)
-- ============================================

-- Create test users
INSERT INTO users (id, username, email, password_hash, display_name, bio, follower_count, following_count) VALUES
    ('11111111-1111-1111-1111-111111111111', 'alice', 'alice@example.com', '$argon2id$v=19$m=65536,t=3,p=4$randomsalt$hashedpassword', 'Alice Johnson', 'Software developer | Coffee enthusiast', 150, 75),
    ('22222222-2222-2222-2222-222222222222', 'bob', 'bob@example.com', '$argon2id$v=19$m=65536,t=3,p=4$randomsalt$hashedpassword', 'Bob Smith', 'Tech blogger', 89, 120),
    ('33333333-3333-3333-3333-333333333333', 'charlie', 'charlie@example.com', '$argon2id$v=19$m=65536,t=3,p=4$randomsalt$hashedpassword', 'Charlie Brown', 'Just here for the memes', 45, 200);

-- Note: The password hashes above are placeholders. Real passwords should be hashed with argon2.