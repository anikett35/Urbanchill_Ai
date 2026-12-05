import { LogoMark } from './Logo';

export default function AppLoader({ label }: { label: string }) {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-[#071318]" role="status">
      <LogoMark size={48} className="animate-pulse" />
      <p className="text-sm text-[#bccbcd]">{label}</p>
    </div>
  );
}
