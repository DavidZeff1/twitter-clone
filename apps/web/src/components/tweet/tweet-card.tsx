"use client";

import Link from "next/link";
import { Tweet } from "@/types/tweet";
import { Avatar } from "@/components/ui/avatar";
import { TweetActions } from "./tweet-actions";
import { formatRelativeTime } from "@/lib/utils/format-date";
import { BadgeCheck } from "lucide-react";

interface TweetCardProps {
  tweet: Tweet;
  onUpdate?: (tweet: Tweet) => void;
  showThread?: boolean;
}

export function TweetCard({
  tweet,
  onUpdate,
  showThread = false,
}: TweetCardProps) {
  const handleUpdate = (updates: Partial<Tweet>) => {
    if (onUpdate) {
      onUpdate({ ...tweet, ...updates });
    }
  };

  return (
    <article className="px-4 py-3 border-b border-twitter-border hover:bg-white/[0.03] transition-colors">
      {/* Reply indicator */}
      {tweet.replyTo && showThread && (
        <div className="ml-6 mb-2 text-sm text-twitter-gray">
          Replying to{" "}
          <Link
            href={`/${tweet.replyTo.author.username}`}
            className="text-twitter-blue hover:underline"
          >
            @{tweet.replyTo.author.username}
          </Link>
        </div>
      )}

      <div className="flex gap-3">
        {/* Avatar */}
        <Link href={`/${tweet.author.username}`} className="flex-shrink-0">
          <Avatar src={tweet.author.avatarUrl} alt={tweet.author.displayName} />
        </Link>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-center gap-1 text-sm">
            <Link
              href={`/${tweet.author.username}`}
              className="font-bold hover:underline truncate"
            >
              {tweet.author.displayName}
            </Link>
            {tweet.author.isVerified && (
              <BadgeCheck className="w-4 h-4 text-twitter-blue flex-shrink-0" />
            )}
            <Link
              href={`/${tweet.author.username}`}
              className="text-twitter-gray truncate"
            >
              @{tweet.author.username}
            </Link>
            <span className="text-twitter-gray">·</span>
            <Link
              href={`/tweet/${tweet.id}`}
              className="text-twitter-gray hover:underline flex-shrink-0"
            >
              {formatRelativeTime(tweet.createdAt)}
            </Link>
          </div>

          {/* Tweet content */}
          <Link href={`/tweet/${tweet.id}`}>
            <p className="mt-1 whitespace-pre-wrap break-words">
              {tweet.content}
            </p>
          </Link>

          {/* Quote tweet */}
          {tweet.quoteTweet && (
            <Link
              href={`/tweet/${tweet.quoteTweet.id}`}
              className="mt-3 block border border-twitter-border rounded-2xl p-3 hover:bg-white/5"
            >
              <div className="flex items-center gap-2 text-sm">
                <Avatar src={tweet.quoteTweet.author.avatarUrl} size="sm" />
                <span className="font-bold">
                  {tweet.quoteTweet.author.displayName}
                </span>
                <span className="text-twitter-gray">
                  @{tweet.quoteTweet.author.username}
                </span>
              </div>
              <p className="mt-1 text-sm">{tweet.quoteTweet.content}</p>
            </Link>
          )}

          {/* Actions */}
          <TweetActions tweet={tweet} onUpdate={handleUpdate} />
        </div>
      </div>
    </article>
  );
}
