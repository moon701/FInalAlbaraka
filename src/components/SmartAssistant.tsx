import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, Send, X, Bot } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext.tsx';

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export const SmartAssistant: React.FC = () => {
  const { lang } = usePlatform();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messages.length === 0) {
      setMessages([
        {
          role: 'model',
          text:
            lang === 'ar'
              ? 'مرحبًا بك في المساعد الذكي لمدينة البركة لرعاية الأيتام. يمكنني مساعدتك في استكشاف المبادرات، آلية كفالة الأيتام، خطوات التبرع والتحقق من الإيصالات، أو التطوع.'
              : 'Welcome to the Al-Baraka Smart Assistant. I can help you explore active initiatives, understand orphan sponsorship, check donation & receipt verification steps, or volunteer.',
        },
      ]);
    }
  }, [lang, messages.length]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  const quickPrompts =
    lang === 'ar'
      ? [
          'كيف أتبرع وأرفع إيصال الدفع؟',
          'ما هي خطوات التحقق من الإيصال؟',
          'كيف أكفل يتيمًا مع الحفاظ على الخصوصية؟',
        ]
      : [
          'How do I donate and upload a receipt?',
          'How does payment verification work?',
          'How can I sponsor an orphan?',
        ];

  const sendMessage = async (textToSend?: string) => {
    const query = (textToSend ?? input).trim();
    if (!query || loading) return;

    const updated = [...messages, { role: 'user' as const, text: query }];
    setMessages(updated);
    if (!textToSend) setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/public/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          lang,
          history: updated.slice(1, -1),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'model',
            text:
              data.error ||
              (lang === 'ar'
                ? 'تعذر الوصول إلى خدمة المساعد الذكي حاليًا.'
                : 'Unable to reach Smart Assistant right now.'),
          },
        ]);
      } else {
        setMessages((prev) => [...prev, { role: 'model', text: data.reply }]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text:
            lang === 'ar'
              ? 'حدث خطأ في الاتصال بالخادم.'
              : 'Connection error while contacting the assistant.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 end-5 z-50 no-print">
      {open ? (
        <div
          className="w-[350px] sm:w-[390px] h-[500px] max-h-[80vh] bg-white border border-slate-200 rounded-2xl shadow-xl flex flex-col overflow-hidden"
          role="dialog"
          aria-label={lang === 'ar' ? 'المساعد الذكي' : 'Smart Assistant'}
        >
          <div className="bg-[#1A4F7A] text-white px-4 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="text-sm font-bold leading-tight">
                  {lang === 'ar' ? 'المساعد الذكي - مدينة البركة' : 'Al-Baraka Smart Assistant'}
                </div>
                <div className="text-[11px] text-[#EAF2F8]/90">
                  {lang === 'ar' ? 'إرشاد المبادرات والتبرع والكفالة' : 'Initiatives, Sponsorship & Donation Guide'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
              aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F5F7FA]">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#1A4F7A] text-white'
                      : 'bg-white border border-slate-200 text-[#263445]'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-500">
                  {lang === 'ar' ? 'جاري إعداد الإجابة...' : 'Preparing response...'}
                </div>
              </div>
            )}
          </div>

          <div className="px-3 pt-2 pb-1 bg-white border-t border-slate-100 flex flex-wrap gap-1.5">
            {quickPrompts.map((qp, i) => (
              <button
                key={i}
                type="button"
                onClick={() => sendMessage(qp)}
                className="text-[11px] px-2.5 py-1 rounded-md bg-[#EAF2F8] text-[#1A4F7A] hover:bg-[#1A4F7A] hover:text-white transition-colors cursor-pointer"
              >
                {qp}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                lang === 'ar' ? 'اكتب سؤالك هنا...' : 'Ask about initiatives, donations...'
              }
              className="flex-1 text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#1A4F7A]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2.5 rounded-lg bg-[#E07B39] text-white hover:bg-[#c8692c] disabled:opacity-50 transition-colors cursor-pointer"
              aria-label={lang === 'ar' ? 'إرسال' : 'Send'}
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2.5 px-4 py-3 rounded-full bg-[#1A4F7A] text-white shadow-lg hover:bg-[#1A2332] transition-colors cursor-pointer"
          aria-label={lang === 'ar' ? 'فتح المساعد الذكي' : 'Open Smart Assistant'}
        >
          <MessageCircle className="w-5 h-5 text-[#E07B39]" />
          <span className="text-sm font-semibold whitespace-nowrap">
            {lang === 'ar' ? 'المساعد الذكي' : 'Smart Assistant'}
          </span>
        </button>
      )}
    </div>
  );
};
