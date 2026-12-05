'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, MessageSquare, X } from 'lucide-react';
import type { CityResult, HeatRisk } from '@/lib/globeConfig';
import { RiskTag } from '@/components/ui/kit';

interface HeatAlertBroadcastModalProps {
  isOpen: boolean;
  onClose: () => void;
  city?: CityResult | { name: string; displayName?: string };
  cityName?: string;
  currentTemp: number;
  heatRisk: HeatRisk;
  sectorName?: string;
}

const CHANNELS = [
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'sms', label: 'SMS' },
  { id: 'voice', label: 'Phone script' },
] as const;

const RISK_MARATHI: Record<HeatRisk, string> = { Low: 'कमी', Moderate: 'मध्यम', High: 'जास्त', Critical: 'गंभीर' };

/**
 * Drafts a public heat advisory. Nothing is sent from here: UrbanChill has no
 * SMS or calling service, so the text is copied or opened in WhatsApp for a
 * person to check and send.
 */
export default function HeatAlertBroadcastModal({
  isOpen,
  onClose,
  city,
  cityName,
  currentTemp,
  heatRisk,
  sectorName,
}: HeatAlertBroadcastModalProps) {
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]['id']>('whatsapp');
  const [language, setLanguage] = useState<'en' | 'mr'>('en');
  const [phone, setPhone] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const close = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const name = cityName || city?.name || 'your area';
  const area = sectorName ? `${sectorName} (${name})` : city?.displayName || name;
  const place = sectorName || name;
  const temp = `${currentTemp.toFixed(1)}°C`;

  const drafts = {
    en: {
      whatsapp: `*Heat advisory*
Area: ${area}
Estimated ground temperature: ${temp}
Heat risk: ${heatRisk}

- Drink water often.
- Avoid direct sun between 12 noon and 4 pm.
- Check on older people, children and outdoor workers.`,
      sms: `Heat advisory for ${place}: ground about ${temp}, ${heatRisk} risk. Drink water. Avoid sun 12-4pm.`,
      voice: `This is a heat advisory for ${place}. Estimated ground temperature is ${temp} and heat risk is ${heatRisk}. Please drink water often, avoid direct sun between 12 noon and 4 pm, and check on older neighbours.`,
    },
    mr: {
      whatsapp: `*उष्णता सूचना*
परिसर: ${area}
जमिनीचे अंदाजे तापमान: ${temp}
उष्णता धोका: ${RISK_MARATHI[heatRisk]}

- वारंवार पाणी प्या.
- दुपारी १२ ते ४ दरम्यान थेट उन्हात जाणे टाळा.
- ज्येष्ठ नागरिक, लहान मुले आणि बाहेर काम करणाऱ्यांची काळजी घ्या.`,
      sms: `${place} उष्णता सूचना: जमीन सुमारे ${temp}. पाणी प्या. दुपारी १२-४ उन्हात जाऊ नका.`,
      voice: `${place} परिसरासाठी उष्णता सूचना. जमिनीचे अंदाजे तापमान ${temp} आहे. कृपया वारंवार पाणी प्या आणि दुपारी १२ ते ४ दरम्यान थेट उन्हात जाणे टाळा.`,
    },
  };
  const message = drafts[language][channel];

  const copy = async () => {
    await navigator.clipboard.writeText(message);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const openWhatsApp = () => {
    const number = phone.replace(/\D/g, '');
    const query = `text=${encodeURIComponent(message)}${number ? `&phone=${number}` : ''}`;
    window.open(`https://api.whatsapp.com/send?${query}`, '_blank', 'noopener');
  };

  return (
    <div className="dialog-overlay" role="dialog" aria-modal="true" aria-label="Draft a heat alert">
      <div className="panel max-h-[92vh] w-full max-w-lg overflow-y-auto p-6 text-left shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base">Draft a heat alert</h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">For {area}. Check the text before you send it.</p>
            <div className="mt-2"><RiskTag level={heatRisk} /></div>
          </div>
          <button onClick={onClose} className="btn btn-ghost btn-icon" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex flex-wrap justify-between gap-2">
          <div className="flex gap-1" role="group" aria-label="Format">
            {CHANNELS.map((c) => (
              <button key={c.id} onClick={() => setChannel(c.id)} aria-pressed={channel === c.id} className={`btn h-8 ${channel === c.id ? 'btn-primary' : 'btn-secondary'}`}>
                {c.label}
              </button>
            ))}
          </div>
          <select value={language} onChange={(e) => setLanguage(e.target.value as 'en' | 'mr')} className="field h-8 w-auto py-0" aria-label="Language">
            <option value="en">English</option>
            <option value="mr">मराठी</option>
          </select>
        </div>

        <textarea readOnly value={message} rows={channel === 'whatsapp' ? 9 : 5} aria-label="Alert text" className="field mt-3 h-auto resize-none py-3 leading-relaxed" />
        {channel === 'sms' && <p className="mt-1 text-xs">{message.length} characters</p>}

        {channel === 'whatsapp' && (
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone with country code (optional)" aria-label="Phone number" className="field mt-3" />
        )}

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button onClick={copy} className="btn btn-secondary">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied' : 'Copy text'}
          </button>
          {channel === 'whatsapp' && (
            <button onClick={openWhatsApp} className="btn btn-primary">
              <MessageSquare className="h-4 w-4" />
              Open in WhatsApp
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
