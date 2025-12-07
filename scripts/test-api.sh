#!/bin/bash

BASE_URL="http://localhost:3001"
EMAIL="apitest_$(date +%s)@example.com"
PASSWORD="Password123"
USERNAME="apitest_$(date +%s)"

echo "🐦 Twitter Clone - API Test Suite"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Health check
echo "1️⃣  Health Check..."
HEALTH=$(curl -s "$BASE_URL/health")
echo "   $HEALTH" | jq -c '.'
echo ""

# Register
echo "2️⃣  Register User..."
REGISTER=$(curl -s -X POST "$BASE_URL/api/auth/register" \
  -H "Content-Type: application/json" \
  -d "{\"username\":\"$USERNAME\",\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\",\"displayName\":\"API Tester\"}")
TOKEN=$(echo $REGISTER | jq -r '.data.accessToken // empty')

if [ -z "$TOKEN" ]; then
  echo "   ❌ Registration failed: $REGISTER"
  exit 1
fi
echo "   ✅ Registered successfully"
echo ""

# Get profile
echo "3️⃣  Get Profile..."
PROFILE=$(curl -s "$BASE_URL/api/auth/me" -H "Authorization: Bearer $TOKEN")
USER_ID=$(echo $PROFILE | jq -r '.data.user.id')
echo "   User ID: $USER_ID"
echo ""

# Create tweet
echo "4️⃣  Create Tweet..."
TWEET=$(curl -s -X POST "$BASE_URL/api/tweets" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"content":"Hello from API test! #testing"}')
TWEET_ID=$(echo $TWEET | jq -r '.data.tweet.id // empty')

if [ -z "$TWEET_ID" ]; then
  echo "   ❌ Tweet creation failed: $TWEET"
else
  echo "   ✅ Tweet created: $TWEET_ID"
fi
echo ""

# Like tweet
echo "5️⃣  Like Tweet..."
LIKE=$(curl -s -X POST "$BASE_URL/api/tweets/$TWEET_ID/like" \
  -H "Authorization: Bearer $TOKEN")
echo "   $(echo $LIKE | jq -c '.data')"
echo ""

# Get timeline
echo "6️⃣  Get Timeline..."
TIMELINE=$(curl -s "$BASE_URL/api/timeline/home?limit=5" \
  -H "Authorization: Bearer $TOKEN")
TIMELINE_COUNT=$(echo $TIMELINE | jq '.data.tweets | length')
echo "   Tweets in timeline: $TIMELINE_COUNT"
echo ""

# Search
echo "7️⃣  Search Tweets..."
SEARCH=$(curl -s "$BASE_URL/api/search/tweets?q=testing" \
  -H "Authorization: Bearer $TOKEN")
SEARCH_COUNT=$(echo $SEARCH | jq '.data.tweets | length')
echo "   Search results: $SEARCH_COUNT"
echo ""

# Get notifications
echo "8️⃣  Get Notifications..."
NOTIFS=$(curl -s "$BASE_URL/api/notifications/count" \
  -H "Authorization: Bearer $TOKEN")
echo "   $(echo $NOTIFS | jq -c '.data')"
echo ""

# Get conversations
echo "9️⃣  Get Conversations..."
CONVOS=$(curl -s "$BASE_URL/api/messages/conversations" \
  -H "Authorization: Bearer $TOKEN")
CONVO_COUNT=$(echo $CONVOS | jq '.data.conversations | length')
echo "   Conversations: $CONVO_COUNT"
echo ""

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ API Test Complete!"
echo ""