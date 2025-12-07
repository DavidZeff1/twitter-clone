"use client";

import { useState } from "react";
import { useAuthStore } from "@/stores/auth.store";
import { tweetsApi } from "@/lib/api/tweets";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Tweet } from "@/types/tweet";
import { Image, Smile, MapPin, CalendarDays } from "lucide-react";

interface ComposeTweetProps {
  replyTo?: Tweet;
  onSuccess?: (tweet: Tweet) => void;
  placeholder?: string;
  autoFocus?: boolean;
}

export function ComposeTweet({
  replyTo,
  onSuccess,
  placeholder = "What's happening?",
  autoFocus,
}: ComposeTweetProps) {
  const { user } = useAuthStore();
  const [content, setContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const maxLength = 280;
  const remaining = maxLength - content.length;

  const handleSubmit = async () => {
    if (!content.trim() || isSubmitting) return;

    setIsSubmitting(true);
    setError("");

    try {
      const result = await tweetsApi.create(content.trim(), replyTo?.id);

      if (result.success && result.data) {
        setContent("");
        onSuccess?.(result.data.tweet);
      } else {
        setError(result.error?.message || "Failed to post tweet");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!user) return null;

  return (
    <div className="px-4 py-3 border-b border-twitter-border">
      <div className="flex gap-3">
        <Avatar src={user.avatarUrl} alt={user.displayName} />

        <div className="flex-1">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={placeholder}
            autoFocus={autoFocus}
            className="w-full bg-transparent resize-none outline-none text-xl placeholder:text-twitter-gray min-h-[120px]"
            maxLength={maxLength}
          />

          {error && <p className="text-red-500 text-sm mb-2">{error}</p>}

          <div className="flex items-center justify-between border-t border-twitter-border pt-3">
            <div className="flex items-center gap-1 -ml-2">
              <button className="p-2 rounded-full hover:bg-twitter-blue/10 text-twitter-blue">
                <Image className="w-5 h-5" />
              </button>
              <button className="p-2 rounded-full hover:bg-twitter-blue/10 text-twitter-blue">
                <Smile className="w-5 h-5" />
              </button>
              <button className="p-2 rounded-full hover:bg-twitter-blue/10 text-twitter-blue">
                <MapPin className="w-5 h-5" />
              </button>
              <button className="p-2 rounded-full hover:bg-twitter-blue/10 text-twitter-blue">
                <CalendarDays className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              {content.length > 0 && (
                <span
                  className={clsx(
                    "text-sm",
                    remaining < 0
                      ? "text-red-500"
                      : remaining < 20
                      ? "text-yellow-500"
                      : "text-twitter-gray"
                  )}
                >
                  {remaining}
                </span>
              )}
              <Button
                variant="secondary"
                onClick={handleSubmit}
                disabled={!content.trim() || remaining < 0 || isSubmitting}
                isLoading={isSubmitting}
              >
                {replyTo ? "Reply" : "Post"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Add this import at the top
import { clsx } from "clsx";
