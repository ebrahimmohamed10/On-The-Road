import appLogo from '../assets/app-logo.png';

interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className = 'h-9 w-auto object-contain' }: BrandLogoProps) {
  return <img src={appLogo} alt="On The Road" className={className} />;
}
