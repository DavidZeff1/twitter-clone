"use client";

import { useState } from "react";
import { MessageCircle, Repeat2, Heart, Bookmark, Share } from "lucide-react";
import { clsx } from "clsx";
import { Tweet } from "@/types/tweet";
import { tweetsApi } from "@/lib/api/tweets";
import { formatNumber } from "@/lib/utils/format-number";
import { useAuthStore } from "@/stores/auth.store";

interface TweetActionsProps {
  tweet: Tweet;
  onUpdate: (updates: Partial<Tweet>) => void;
}

export function TweetActions({ tweet, onUpdate }: TweetActionsProps) {
  const { isAuthenticated } = useAuthStore();
  const [isLiking, setIsLiking] = useState(false);
  const [isRetweeting, setIsRetweeting] = useState(false);
  const [isBookmarking, setIsBookmarking] = useState(false);

  const handleLike = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isAuthenticated || isLiking) return;

    setIsLiking(true);
    try {
      if (tweet.isLiked) {
        const result = await tweetsApi.unlike(tweet.id);
        if (result.success && result.data) {
          onUpdate({ isLiked: false, likeCount: result.data.likeCount });
        }
      } else {
        const result = await tweetsApi.like(tweet.id);
        if (result.success && result.data) {
          onUpdate({ isLiked: true, likeCount: result.data.likeCount });
        }
      }
    } finally {
      setIsLiking(false);
    }
  };

  const handleRetweet = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isAuthenticated || isRetweeting) return;

    setIsRetweeting(true);
    try {
      if (tweet.isRetweeted) {
        const result = await tweetsApi.unretweet(tweet.id);
        if (result.success && result.data) {
          onUpdate({
            isRetweeted: false,
            retweetCount: result.data.retweetCount,
          });
        }
      } else {
        const result = await tweetsApi.retweet(tweet.id);
        if (result.success && result.data) {
          onUpdate({
            isRetweeted: true,
            retweetCount: result.data.retweetCount,
          });
        }
      }
    } finally {
      setIsRetweeting(false);
    }
  };

  const handleBookmark = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isAuthenticated || isBookmarking) return;

    setIsBookmarking(true);
    try {
      if (tweet.isBookmarked) {
        const result = await tweetsApi.unbookmark(tweet.id);
        if (result.success) {
          onUpdate({ isBookmarked: false });
        }
      } else {
        const result = await tweetsApi.bookmark(tweet.id);
        if (result.success) {
          onUpdate({ isBookmarked: true });
        }
      }
    } finally {
      setIsBookmarking(false);
    }
  };

  return (
    <div className="flex items-center justify-between mt-3 max-w-md -ml-2">
      {/* Reply */}
      <button className="flex items-center gap-1 text-twitter-gray hover:text-twitter-blue group">
        <div className="p-2 rounded-full group-hover:bg-twitter-blue/10">
          <MessageCircle className="w-5 h-5" />
        </div>
        {tweet.replyCount > 0 && (
          <span className="text-sm">{formatNumber(tweet.replyCount)}</span>
        )}
      </button>

      {/* Retweet */}
      <button
        onClick={handleRetweet}
        className={clsx(
          "flex items-center gap-1 group",
          tweet.isRetweeted
            ? "text-green-500"
            : "text-twitter-gray hover:text-green-500"
        )}
      >
        <div className="p-2 rounded-full group-hover:bg-green-500/10">
          <Repeat2 className="w-5 h-5" />
        </div>
        {tweet.retweetCount > 0 && (
          <span className="text-sm">{formatNumber(tweet.retweetCount)}</span>
        )}
      </button>

      {/* Like */}
      <button
        onClick={handleLike}
        className={clsx(
          "flex items-center gap-1 group",
          tweet.isLiked
            ? "text-pink-600"
            : "text-twitter-gray hover:text-pink-600"
        )}
      >
        <div className="p-2 rounded-full group-hover:bg-pink-600/10">
          <Heart className={clsx("w-5 h-5", tweet.isLiked && "fill-current")} />
        </div>
        {tweet.likeCount > 0 && (
          <span className="text-sm">{formatNumber(tweet.likeCount)}</span>
        )}
      </button>

      {/* Bookmark */}
      <button
        onClick={handleBookmark}
        className={clsx(
          "flex items-center gap-1 group",
          tweet.isBookmarked
            ? "text-twitter-blue"
            : "text-twitter-gray hover:text-twitter-blue"
        )}
      >
        <div className="p-2 rounded-full group-hover:bg-twitter-blue/10">
          <Bookmark
            className={clsx("w-5 h-5", tweet.isBookmarked && "fill-current")}
          />
        </div>
      </button>

      {/* Share */}
      <button className="flex items-center text-twitter-gray hover:text-twitter-blue group">
        <div className="p-2 rounded-full group-hover:bg-twitter-blue/10">
          <Share className="w-5 h-5" />
        </div>
      </button>
    </div>
  );
}
