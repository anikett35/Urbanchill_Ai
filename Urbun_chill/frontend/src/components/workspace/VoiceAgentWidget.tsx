'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, Volume2, VolumeX, Send, X } from 'lucide-react';

import type { CityResult, AnalyzeResult } from '@/lib/globeConfig';
import { fetchVoiceAgentResponse, type VoiceAgentResponse } from '@/lib/apiClient';

interface VoiceAgentWidgetProps {
  city: CityResult;
  analyzeResult: AnalyzeResult | null;
  isOpenExternal?: boolean;
  onToggleExternal?: () => void;
}

interface SpeechResultEvent {
  results: { 0: { 0: { transcript: string } } };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: () => void;
  onresult: (event: SpeechResultEvent) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

interface ChatMessage {
  id: string;
  sender: 'agent' | 'user';
  text: string;
  timestamp: string;
}

// Minimal markdown: paragraphs, bullets, ### headings, **bold**, `code`.
function FormattedMessageText({ text }: { text: string }) {
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (trimmed.startsWith('### ')) {
          return (
            <p key={i} className="pt-1 font-semibold text-gray-900 dark:text-white">
              {renderInlineTokens(trimmed.slice(4))}
            </p>
          );
        }
        const isBullet = trimmed.startsWith('- ') || /^\d+\.\s/.test(trimmed);
        if (isBullet) {
          return (
            <div key={i} className="flex gap-2 pl-1">
              <span aria-hidden="true" className="mt-[0.6em] h-1 w-1 shrink-0 rounded-full bg-gray-400" />
              <span>{renderInlineTokens(trimmed.replace(/^-\s+|^\d+\.\s+/, ''))}</span>
            </div>
          );
        }
        return <p key={i}>{renderInlineTokens(trimmed)}</p>;
      })}
    </div>
  );
}

function renderInlineTokens(str: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*.*?\*\*|`.*?`)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(str)) !== null) {
    if (match.index > lastIdx) parts.push(str.substring(lastIdx, match.index));
    const token = match[0];
    if (token.startsWith('**')) {
      parts.push(
        <strong key={key++} className="font-semibold text-gray-900 dark:text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else {
      parts.push(
        <code key={key++} className="rounded bg-gray-200/70 px-1 py-0.5 font-mono text-[12px] dark:bg-gray-700">
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIdx = regex.lastIndex;
  }
  if (lastIdx < str.length) parts.push(str.substring(lastIdx));
  return parts;
}

export default function VoiceAgentWidget({ city, analyzeResult, isOpenExternal, onToggleExternal }: VoiceAgentWidgetProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = isOpenExternal !== undefined ? isOpenExternal : internalOpen;
  const setIsOpen = (val: boolean) => {
    setInternalOpen(val);
    if (onToggleExternal && val !== isOpen) onToggleExternal();
  };

  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([
    'Analyze Current Heat Risk',
    'How to reduce heat by 2°C?',
    'Show hottest sector',
    'हिंदी में बात करें',
  ]);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // Greeting follows live readings for the selected city.
  const currentCityName = city.name;
  const currentLstVal = analyzeResult?.lst ?? null;
  const currentRiskVal = analyzeResult?.heatRisk ?? null;

  useEffect(() => {
    const currentLst = currentLstVal !== null ? `${currentLstVal.toFixed(1)}°C` : 'still loading';
    const currentRisk = currentRiskVal ?? 'still loading';

    const greetingText =
      language === 'hi'
        ? `नमस्ते! मैं ${currentCityName} के लिए ज़मीनी सतह तापमान ${currentLst} और हीट रिस्क ${currentRisk} बता सकता हूँ। आप क्या जानना चाहेंगे?`
        : `Ask me about heat in **${currentCityName}**. Estimated ground temperature is **${currentLst}** and heat risk is **${currentRisk}**.`;

    setMessages([
      {
        id: 'welcome',
        sender: 'agent',
        text: greetingText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);

    setSuggestions(
      language === 'hi'
        ? ['हीट रिस्क का विश्लेषण करें', 'गर्मी कैसे कम करें?', 'सबसे गर्म इलाका कौन सा है?', 'सिमुलेशन चलाएं']
        : ['Analyze current heat risk', 'How to reduce heat by 2°C?', 'Show hottest sector', 'Simulate +20% trees']
    );
  }, [currentCityName, language, currentLstVal, currentRiskVal]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const speakText = (text: string) => {
    if (isMuted || typeof window === 'undefined' || !window.speechSynthesis) return;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === 'hi' ? 'hi-IN' : 'en-US';
    utterance.rate = 1.02;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    if (language === 'hi') {
      const hindiVoice = voices.find((v) => v.lang.includes('hi') || v.name.toLowerCase().includes('hindi'));
      if (hindiVoice) utterance.voice = hindiVoice;
    } else {
      const engVoice = voices.find(
        (v) => v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha'))
      );
      if (engVoice) utterance.voice = engVoice;
    }

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  const handleToggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
    try {
      if (recognitionRef.current) {
        recognitionRef.current.lang = language === 'hi' ? 'hi-IN' : 'en-US';
        recognitionRef.current.start();
      }
    } catch (err) {
      console.warn('Speech recognition start notice:', err);
    }
  };

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || inputText).trim();
    // Wait for the analysis so the assistant never answers from made-up readings.
    if (!query || isLoading || !analyzeResult) return;

    setInputText('');

    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    const cityCtx = {
      city: city.name,
      lat: city.lat,
      lon: city.lon,
      lst: analyzeResult.lst,
      ambientTemp: analyzeResult.ambientTemp,
      heatRisk: analyzeResult.heatRisk,
      ndvi: analyzeResult.ndvi,
      humidity: analyzeResult.humidity,
      airQualityIndex: analyzeResult.airQualityIndex,
      topHeatZones: analyzeResult.topHeatZones,
      recommendations: analyzeResult.recommendations,
    };

    try {
      const data: VoiceAgentResponse = await fetchVoiceAgentResponse(query, cityCtx, language);

      setMessages((prev) => [
        ...prev,
        {
          id: `agent_${Date.now()}`,
          sender: 'agent',
          text: data.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      if (data.suggestions && data.suggestions.length > 0) setSuggestions(data.suggestions);
      if (!isMuted && data.speech) speakText(data.speech);
    } catch (err) {
      console.error('Agent chat error:', err);
      setMessages((prev) => [
        ...prev,
        {
          id: `error_${Date.now()}`,
          sender: 'agent',
          text: language === 'hi' ? 'जवाब नहीं मिला। कृपया फिर से प्रयास करें।' : 'The assistant did not respond. Try again.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  // Speech recognition setup
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const Ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Ctor) return;

    const recognition = new Ctor();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = language === 'hi' ? 'hi-IN' : 'en-US';

    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event: SpeechResultEvent) => {
      const transcript = event.results[0][0].transcript;
      if (transcript) handleSendMessage(transcript);
    };
    recognition.onerror = (event: { error: string }) => {
      console.warn('[UrbanChill Voice] Recognition error:', event.error);
      setIsListening(false);
    };
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    // handleSendMessage is recreated each render; the recognizer reads the latest one on each result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, city.name, analyzeResult]);

  const handleLanguageToggle = (newLang: 'en' | 'hi') => {
    setLanguage(newLang);
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  const status = analyzeResult?.lst ? `${analyzeResult.lst.toFixed(1)}°C ground` : 'Loading readings';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          role="dialog"
          aria-label="UrbanChill assistant"
          className="panel fixed bottom-4 right-4 z-50 flex h-[min(540px,calc(100vh-6rem))] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden p-0 shadow-2xl sm:bottom-6 sm:right-6"
        >
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                {language === 'hi' ? 'अर्बनचिल सहायक' : 'UrbanChill assistant'}
              </h3>
              <p className="truncate text-xs">
                {city.name} · {status}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="flex rounded-lg border border-border p-0.5 text-xs" role="group" aria-label="Language">
                {(['en', 'hi'] as const).map((lang) => (
                  <button
                    key={lang}
                    onClick={() => handleLanguageToggle(lang)}
                    aria-pressed={language === lang}
                    className={`rounded-md px-2 py-1 font-semibold ${
                      language === lang ? 'bg-primary text-white' : 'text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white'
                    }`}
                  >
                    {lang === 'en' ? 'EN' : 'हिन्दी'}
                  </button>
                ))}
              </div>
              <button
                onClick={() => {
                  setIsMuted(!isMuted);
                  if (!isMuted && typeof window !== 'undefined' && window.speechSynthesis) {
                    window.speechSynthesis.cancel();
                    setIsSpeaking(false);
                  }
                }}
                className="btn btn-ghost btn-icon"
                aria-label={isMuted ? 'Unmute spoken replies' : 'Mute spoken replies'}
                aria-pressed={isMuted}
              >
                {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button onClick={() => setIsOpen(false)} className="btn btn-ghost btn-icon" aria-label="Close assistant">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <AnimatePresence>
            {(isSpeaking || isListening) && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                role="status"
                className="overflow-hidden border-b border-border"
              >
                <p className="px-4 py-2 text-xs font-medium text-gray-900 dark:text-white">
                  {isListening
                    ? language === 'hi' ? 'सुन रहे हैं... बोलिए' : 'Listening. Speak now.'
                    : language === 'hi' ? 'जलवायु सलाहकार बोल रहे हैं...' : 'Reading the reply aloud.'}
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 text-[13px] leading-relaxed">
            {messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 ${
                    m.sender === 'user'
                      ? 'rounded-br-md bg-primary text-white [&_code]:bg-white/20 [&_strong]:text-white'
                      : 'rounded-bl-md bg-gray-100 text-gray-800 dark:bg-gray-750 dark:text-gray-100'
                  }`}
                >
                  <FormattedMessageText text={m.text} />
                </div>
                <time className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">{m.timestamp}</time>
              </div>
            ))}

            {isLoading && (
              <p role="status" className="text-xs">
                {language === 'hi' ? 'जलवायु मॉडल विश्लेषण कर रहा है...' : 'Checking the heat model...'}
              </p>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="flex gap-1.5 overflow-x-auto border-t border-border px-3 py-2.5 scrollbar-none">
            {suggestions.map((s) => (
              <button key={s} onClick={() => handleSendMessage(s)} className="btn btn-secondary h-7 shrink-0 rounded-full px-3 text-xs">
                {s}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 border-t border-border p-3">
            <button
              onClick={handleToggleListening}
              className="btn btn-secondary btn-icon"
              aria-label={isListening ? 'Stop listening' : 'Speak your question'}
              aria-pressed={isListening}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>

            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
              placeholder={language === 'hi' ? 'पूछें (जैसे: पुणे का हीट रिस्क क्या है?)' : `Ask about ${city.name}'s heat risk`}
              aria-label="Your question"
              className="field"
            />

            <button
              onClick={() => handleSendMessage()}
              disabled={!inputText.trim() || isLoading}
              className="btn btn-primary btn-icon"
              aria-label="Send"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
