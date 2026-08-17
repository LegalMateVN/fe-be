"use client";

import React, { useState, useEffect, useRef } from "react";

import {
  Send,
  User,
  Bot,
  Loader2,
  Scale,
  ChevronDown,
  Paperclip,
  Image as ImageIcon,
  Camera,
  Plus,
  Search,
  MessageSquare,
  Settings,
  Menu,
  X,
  Mic,
  Pin,
  AlertCircle,
  LogOut,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { useChatStore } from "@/store/chat-store";

export default function ChatInterface() {
  const messages = useChatStore((state) => state.messages);
  const isLoading = useChatStore((state) => state.isLoading);
  const error = useChatStore((state) => state.error);
  const chatHistory = useChatStore((state) => state.chatHistory);
  const activeSessionId = useChatStore((state) => state.activeSessionId);
  const fetchSessions = useChatStore((state) => state.fetchSessions);
  const selectSession = useChatStore((state) => state.selectSession);
  const createNewSession = useChatStore((state) => state.createNewSession);
  const togglePinStore = useChatStore((state) => state.togglePin);
  const sendMessage = useChatStore((state) => state.sendMessage);

  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  const [inputValue, setInputValue] = useState<string>("");
  const [showScrollButton, setShowScrollButton] = useState<boolean>(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [showUserMenu, setShowUserMenu] = useState<boolean>(false);

  const userMenuRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const userName = user?.name || "Người dùng";

  useEffect(() => {
    fetchSessions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = () => {
    logout();
    setShowUserMenu(false);
    router.push("/login");
  };

  const togglePin = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    togglePinStore(id);
  };

  useEffect(() => {
    if (window.innerWidth < 768) {
      setIsSidebarOpen(false);
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  useEffect(() => {
    if (!isLoading) {
      textareaRef.current?.focus();
    }
  }, [isLoading]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target as Node)
      ) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleScroll = () => {
    if (scrollContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } =
        scrollContainerRef.current;
      setShowScrollButton(scrollHeight - scrollTop - clientHeight > 100);
    }
  };

  const onSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputValue.trim() || isLoading) return;

    const textToSend = inputValue;
    setInputValue("");
    await sendMessage(textToSend);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSubmit();
    }
  };

  const pinnedChats = chatHistory.filter((chat) => chat.isPinned);
  const recentChats = chatHistory.filter((chat) => !chat.isPinned);
  const avatarChar = userName.charAt(0).toUpperCase();

  return (
    <div className="flex h-[100dvh] bg-white font-sans text-gray-800 overflow-hidden w-full relative">
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-20 md:hidden transition-opacity"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-30 flex flex-col bg-gray-50 border-r border-gray-200 transition-[width,transform] duration-300 ease-in-out overflow-hidden ${
          isSidebarOpen
            ? "w-72 translate-x-0"
            : "w-72 -translate-x-full md:w-0 md:translate-x-0 md:border-none"
        } md:relative flex-shrink-0`}
      >
        <div className="w-72 flex flex-col h-full">
          <div className="flex items-center justify-between p-4 h-16">
            <div className="flex items-center gap-3">
              <div className="bg-blue-600 p-1.5 rounded-lg">
                <Scale className="text-white w-5 h-5" />
              </div>
              <span className="font-bold text-lg text-gray-800">LegalMateVN</span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden h-8 w-8 text-gray-500 hover:bg-gray-200"
              onClick={() => setIsSidebarOpen(false)}
            >
              <X className="w-5 h-5" />
            </Button>
          </div>

          <div className="px-4 pb-4 mt-2">
            <Button
              onClick={createNewSession}
              variant="outline"
              className="w-full justify-start rounded-full bg-white border-gray-200 text-gray-700 hover:bg-gray-100 shadow-sm font-medium h-11"
            >
              <Plus className="w-5 h-5 mr-2 text-gray-500" />
              Cuộc trò chuyện mới
            </Button>
          </div>

          <div className="px-4 mb-4">
            <div className="relative flex items-center">
              <Search className="absolute left-3 w-4 h-4 text-gray-400" />
              <Input
                type="text"
                placeholder="Tìm kiếm..."
                className="pl-9 bg-gray-200/50 border-none rounded-lg text-gray-800 h-10 focus-visible:ring-blue-500/50 focus-visible:ring-2"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-3 space-y-4 custom-scrollbar pb-2">
            {pinnedChats.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-gray-400 px-3 py-1 uppercase tracking-wider flex items-center gap-1.5">
                  <Pin className="w-3.5 h-3.5" />
                  Đã ghim
                </p>
                {pinnedChats.map((chat) => (
                  <Button
                    key={chat.id}
                    variant="ghost"
                    onClick={() => selectSession(chat.id)}
                    className={`w-full justify-between px-3 py-6 rounded-lg font-normal group transition-colors ${
                      activeSessionId === chat.id
                        ? "bg-blue-50 text-blue-700"
                        : "hover:bg-gray-200/70 text-gray-700"
                    }`}
                  >
                    <div className="flex items-center gap-3 overflow-hidden">
                      <MessageSquare
                        className={`w-4 h-4 flex-shrink-0 ${activeSessionId === chat.id ? "text-blue-500" : "text-gray-400 group-hover:text-gray-600"}`}
                      />
                      <span className="truncate text-sm">{chat.title}</span>
                    </div>
                    <div
                      onClick={(e) => togglePin(chat.id, e)}
                      className="opacity-0 group-hover:opacity-100 p-1 hover:bg-gray-300 rounded text-gray-500 transition-all"
                      title="Bỏ ghim"
                    >
                      <Pin className="w-4 h-4 fill-current text-blue-600" />
                    </div>
                  </Button>
                ))}
              </div>
            )}

            {recentChats.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-gray-400 px-3 py-1 uppercase tracking-wider mt-2">
                  Gần đây
                </p>
                {recentChats.map((chat) => (
                  <Button
                    key={chat.id}
                    variant="ghost"
                    onClick={() => selectSession(chat.id)}
                    className={`w-full justify-between px-3 py-6 rounded-lg font-normal group transition-colors ${
                      activeSessionId === chat.id
                        ? "bg-blue-50 text-blue-700"
                        : "hover:bg-gray-200/70 text-gray-700"
                    }`}
                  >
                    <div className="flex items-center gap-3 overflow-hidden">
                      <MessageSquare
                        className={`w-4 h-4 flex-shrink-0 ${activeSessionId === chat.id ? "text-blue-500" : "text-gray-400 group-hover:text-gray-600"}`}
                      />
                      <span className="truncate text-sm">{chat.title}</span>
                    </div>
                    <div
                      onClick={(e) => togglePin(chat.id, e)}
                      className="opacity-0 group-hover:opacity-100 p-1 hover:bg-gray-300 rounded text-gray-500 transition-all"
                      title="Ghim"
                    >
                      <Pin className="w-4 h-4" />
                    </div>
                  </Button>
                ))}
              </div>
            )}
          </div>

          <div
            ref={userMenuRef}
            className="p-4 border-t border-gray-200 mt-auto relative"
          >
            {showUserMenu && (
              <div className="absolute bottom-20 left-4 right-4 bg-white border border-gray-200 rounded-xl shadow-xl p-2 z-50 animate-in fade-in slide-in-from-bottom-2">
                <div className="px-3 py-3 border-b border-gray-100 mb-1">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="bg-blue-600 text-white font-bold text-xs">
                        {avatarChar}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-semibold text-gray-800">
                        {userName}
                      </p>
                      <p className="text-xs text-gray-500">
                        {user?.role === "admin" ? "Admin" : "Người dùng"}
                      </p>
                    </div>
                  </div>
                </div>
                {user?.role === "admin" && (
                  <Button
                    variant="ghost"
                    onClick={() => router.push("/users")}
                    className="w-full justify-start gap-3 text-gray-700"
                  >
                    <Settings className="w-4 h-4" />
                    Quản trị hệ thống
                  </Button>
                )}
                <Button
                  variant="ghost"
                  onClick={handleLogout}
                  className="w-full justify-start gap-3 text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                  <LogOut className="w-4 h-4" />
                  Đăng xuất
                </Button>
              </div>
            )}

            <div className="flex items-center justify-between p-2 -mx-2 rounded-lg transition-colors">
              <div className="flex items-center gap-3">
                <Avatar className="h-9 w-9">
                  <AvatarFallback className="bg-blue-600 text-white font-bold text-xs">
                    {avatarChar}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-gray-800">
                    {userName}
                  </span>
                  <span className="text-xs text-gray-500">
                    {user?.role === "admin" ? "Admin" : "Người dùng"}
                  </span>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowUserMenu((prev) => !prev)}
                className={`h-9 w-9 rounded-lg transition-colors ${
                  showUserMenu
                    ? "bg-gray-200 text-gray-700"
                    : "text-gray-400 hover:bg-gray-200/70 hover:text-gray-700"
                }`}
              >
                <Settings className="w-5 h-5" />
              </Button>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 h-full relative bg-white">
        <header className="bg-white/90 backdrop-blur-md px-4 sm:px-6 py-3 flex items-center gap-3 z-10 w-full absolute top-0">
          <Button
            variant="ghost"
            size="icon"
            className="-ml-2 text-gray-600 hover:bg-gray-100 rounded-lg h-10 w-10 md:hidden"
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          >
            <Menu className="w-6 h-6" />
          </Button>
          <div
            className={`font-bold text-gray-800 text-lg flex items-center gap-2 transition-opacity duration-300 ${
              isSidebarOpen ? "opacity-0 md:hidden" : "opacity-100 block"
            }`}
          >
            <Scale className="text-blue-600 w-5 h-5 hidden md:block" />
            LegalMateVN
          </div>
        </header>

        <main
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 pt-16 md:pt-16"
        >
          <div className="w-full max-w-3xl mx-auto space-y-6">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 sm:gap-4 ${
                  msg.role === "user" ? "flex-row-reverse" : "flex-row"
                }`}
              >
                <Avatar
                  className={`w-8 h-8 sm:w-10 sm:h-10 border border-gray-200 ${
                    msg.role === "user" ? "bg-gray-100" : "bg-blue-100"
                  }`}
                >
                  <AvatarFallback
                    className={
                      msg.role === "user" ? "bg-gray-100" : "bg-blue-100"
                    }
                  >
                    {msg.role === "user" ? (
                      <User className="w-5 h-5 sm:w-6 sm:h-6 text-gray-500" />
                    ) : (
                      <Bot className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
                    )}
                  </AvatarFallback>
                </Avatar>

                <div
                  className={`max-w-[85%] sm:max-w-[80%] px-4 sm:px-5 py-3 rounded-2xl ${
                    msg.role === "user"
                      ? "bg-gray-100 text-gray-800 rounded-tr-sm"
                      : "bg-white text-gray-800 border border-gray-200 rounded-tl-sm shadow-sm"
                  }`}
                >
                  <p className="whitespace-pre-wrap leading-relaxed break-words [word-break:break-word] sm:text-base text-sm text-left">
                    {msg.content}
                  </p>
                  {msg.role === "user" && (
                    <span className="text-[10px] sm:text-xs mt-2 block text-gray-400 text-right">
                      {msg.timestamp}
                    </span>
                  )}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex gap-3 sm:gap-4 flex-row">
                <Avatar className="w-8 h-8 sm:w-10 sm:h-10 border border-gray-200">
                  <AvatarFallback className="bg-blue-100">
                    <Bot className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
                  </AvatarFallback>
                </Avatar>
                <div className="bg-white border border-gray-200 shadow-sm rounded-2xl rounded-tl-sm px-4 sm:px-5 py-3 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 text-blue-500 animate-spin" />
                  <span className="text-xs sm:text-sm text-gray-500 font-medium">
                    AI đang suy nghĩ...
                  </span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} className="h-1" />
          </div>
        </main>

        {showScrollButton && (
          <Button
            size="icon"
            onClick={() =>
              messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
            }
            className="absolute bottom-24 left-1/2 -translate-x-1/2 bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 rounded-full shadow-lg transition-all z-20 flex items-center justify-center h-10 w-10"
          >
            <ChevronDown className="w-5 h-5" />
          </Button>
        )}

        <footer className="bg-gradient-to-t from-white via-white to-transparent pt-2 pb-4 px-4 sm:px-6 w-full">
          <div className="w-full max-w-3xl mx-auto relative">
            {error && (
              <div className="mb-3 px-4 py-2.5 bg-red-50 text-red-600 border border-red-200 rounded-lg text-sm flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
                <AlertCircle className="w-4 h-4" />
                <p>{error}</p>
              </div>
            )}

            <form
              onSubmit={onSubmit}
              className="flex items-end gap-1 sm:gap-2 bg-gray-50 border border-gray-300 rounded-3xl p-1.5 sm:p-2 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-500/30 focus-within:border-blue-500 transition-all shadow-sm"
            >
              <div className="flex items-center gap-0.5 sm:gap-1 pb-1 sm:pb-1 pl-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="rounded-full text-gray-500 hover:text-gray-800 hover:bg-gray-200/70 h-10 w-10"
                >
                  <Paperclip className="w-5 h-5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="rounded-full text-gray-500 hover:text-gray-800 hover:bg-gray-200/70 hidden sm:flex h-10 w-10"
                >
                  <ImageIcon className="w-5 h-5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="rounded-full text-gray-500 hover:text-gray-800 hover:bg-gray-200/70 hidden sm:flex h-10 w-10"
                >
                  <Camera className="w-5 h-5" />
                </Button>
              </div>

              <Textarea
                ref={textareaRef}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                autoFocus
                placeholder="Hỏi tôi bất cứ điều gì..."
                className="min-h-0 w-full max-h-32 bg-transparent border-none focus-visible:ring-0 resize-none px-2 py-3 text-sm sm:text-base text-gray-800 outline-none leading-relaxed shadow-none"
                rows={1}
                disabled={isLoading}
              />

              <div className="flex items-center gap-1 pb-1 sm:pb-1 pr-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="rounded-full text-gray-500 hover:text-gray-800 hover:bg-gray-200/70 h-10 w-10"
                >
                  <Mic className="w-5 h-5" />
                </Button>
                <Button
                  type="submit"
                  disabled={!inputValue.trim() || isLoading}
                  size="icon"
                  className="rounded-full bg-black text-white hover:bg-gray-800 h-10 w-10 transition-colors"
                >
                  <Send className="w-5 h-5" />
                </Button>
              </div>
            </form>

            <div className="text-center mt-3">
              <span className="text-[11px] sm:text-xs text-gray-400">
                AI có thể tạo ra thông tin không chính xác. Hãy xác minh các
                thông tin quan trọng.
              </span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
