import {
  Heart,
  Sparkles,
  Smile,
  Clock,
  Sun,
  Flame,
  PartyPopper,
  Feather,
  Eye,
  Moon
} from 'lucide-react';

const ICON_MAP = {
  heart: Heart,
  sparkles: Sparkles,
  smile: Smile,
  clock: Clock,
  sun: Sun,
  flame: Flame,
  party: PartyPopper,
  feather: Feather,
  eye: Eye,
  moon: Moon
};

export default function DedicationToneIcon({ icon = 'heart', className = 'w-4 h-4', filled = false }) {
  const Icon = ICON_MAP[icon] || Heart;
  return <Icon className={`${className}${filled && icon === 'heart' ? ' fill-current' : ''}`} />;
}
