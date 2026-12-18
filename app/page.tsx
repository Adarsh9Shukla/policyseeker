"use client";

import { lazy, Suspense } from "react";
import ChatSkeleton from "@/components/chat/chat-skeleton";

const ChatClient = lazy(
  () => import("@/components/chat/chat-client"),
);

export default function ChatPage() {
  return (
    <Suspense fallback={<ChatSkeleton />}>
      <ChatClient />
    </Suspense>
  );
}
