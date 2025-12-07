"use client";

import { useEffect, useState } from "react";
import { useAuthStore } from "@/stores/auth.store";
import { timelineApi } from "@/lib/api/timeline";
import { Tweet } from "@/types/tweet";

export default function HomePage() {
  const { user, isAuthenticated } = useAuthStore();
  const [tweets, setTweets] = useState<Tweet[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [newTweet, setNewTweet] = useState("");
  const [isPosting, setIsPosting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      loadTimeline();
    }
  }, [isAuthenticated]);

  const loadTimeline = async () => {
    setIsLoading(true);
    try {
      const result = await timelineApi.getHome();
      if (result.success && result.data) {
        setTweets(result.data.tweets);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTweet.trim() || isPosting) return;

    setIsPosting(true);
    try {
      const { tweetsApi } = await import("@/lib/api/tweets");
      const result = await tweetsApi.create(newTweet.trim());
      if (result.success && result.data) {
        setTweets([result.data.tweet, ...tweets]);
        setNewTweet("");
      }
    } finally {
      setIsPosting(false);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <header className="sticky top-0 bg-black/80 backdrop-blur border-b border-gray-800 px-4 py-3">
        <h1 className="text-xl font-bold">Home</h1>
      </header>

      {/* Compose Tweet */}
      <div className="border-b border-gray-800 p-4">
        <div className="flex gap-3">
          <div className="w-10 h-10 rounded-full bg-gray-700 flex-shrink-0" />
          <form onSubmit={handlePost} className="flex-1">
            <textarea
              value={newTweet}
              onChange={(e) => setNewTweet(e.target.value)}
              placeholder="What's happening?"
              className="w-full bg-transparent text-xl placeholder-gray-500 resize-none outline-none min-h-[80px]"
              maxLength={280}
            />
            <div className="flex justify-between items-center mt-2">
              <span className="text-sm text-gray-500">
                {newTweet.length}/280
              </span>
              <button
                type="submit"
                disabled={!newTweet.trim() || isPosting}
                className="bg-blue-500 text-white font-bold px-4 py-2 rounded-full hover:bg-blue-600 disabled:opacity-50"
              >
                {isPosting ? "Posting..." : "Post"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Timeline */}
      <div>
        {isLoading ? (
          <div className="flex justify-center py-8">
            <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : tweets.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <p className="text-lg">No tweets yet</p>
            <p className="text-sm">Be the first to post something!</p>
          </div>
        ) : (
          tweets.map((tweet) => (
            <article
              key={tweet.id}
              className="border-b border-gray-800 p-4 hover:bg-gray-900/50"
            >
              <div className="flex gap-3">
                <div className="w-10 h-10 rounded-full bg-gray-700 flex-shrink-0" />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{tweet.author?.displayName}</span>
                    <span className="text-gray-500">@{tweet.author?.username}</span>
                  </div>
                  <p className="mt-1">{tweet.content}</p>
                  <div className="flex gap-6 mt-3 text-gray-500">
                    <button className="hover:text-blue-500">💬 {tweet.replyCount || 0}</button>
                    <button className="hover:text-green-500">🔁 {tweet.retweetCount || 0}</button>
                    <button className="hover:text-pink-500">❤️ {tweet.likeCount || 0}</button>
                  </div>
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
