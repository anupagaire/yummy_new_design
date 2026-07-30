'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';

interface SectionHeaderProps {

  title: string;
  highlight?: string;
  subtitle?: string;
  badge?: string;
  linkText?: string;
  linkHref?: string;
  
  // Animation & Layout
  withAnimation?: boolean;
  withDivider?: boolean;
  skeleton?: boolean;
  
  // Custom Classes
  className?: string;
  titleClassName?: string;
  subtitleClassName?: string;
  badgeClassName?: string;
  linkClassName?: string;
  dividerClassName?: string;
  
  // Custom Colors (optional overrides)
  titleColor?: string;
  highlightColor?: string;
  subtitleColor?: string;
  badgeBgColor?: string;
  badgeTextColor?: string;
  linkBgColor?: string;
  linkTextColor?: string;
  linkHoverBgColor?: string;
  linkHoverTextColor?: string;
  dividerColor?: string;
}

// ── Skeleton Component ──────────────────────────────────────
function SectionHeaderSkeleton() {
  return (
    <div className="mb-14 md:mb-18 animate-pulse">
<div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 sm:gap-4">
        <div className="space-y-3">
        
          <div className="h-5 w-24 bg-accent/20 rounded-full" />
          
          {/* Title Skeleton */}
          <div className="space-y-2">
            <div className="h-10 w-48 bg-primary/10 rounded-full" />
            <div className="h-10 w-32 bg-secondary/20 rounded-full" />
          </div>
          
          {/* Subtitle Skeleton */}
          <div className="h-4 w-64 bg-primary/5 rounded-full" />
        </div>

        {/* Link Button Skeleton */}
        <div className="h-10 w-32 bg-primary/10 rounded-xl" />
      </div>
      
      {/* Divider Skeleton */}
      <div className="mt-8 w-full h-px bg-primary/5" />
    </div>
  );
}

export default function SectionHeader({
  // Content
  title,
  highlight,
  subtitle,
  badge,
  linkText,
  linkHref,
  withAnimation = true,
  withDivider = true,
  skeleton = false,
  
  // Custom Classes
  className = '',
  titleClassName = '',
  subtitleClassName = '',
  badgeClassName = '',
  linkClassName = '',
  dividerClassName = '',
  
  // Custom Colors (defaults to theme colors)
  titleColor = 'text-primary',
  highlightColor = 'text-secondary',
  subtitleColor = 'text-primary/60',
  badgeBgColor = 'bg-accent/20',
  badgeTextColor = 'text-primary',
  linkBgColor = 'bg-transparent',
  linkTextColor = 'text-secondary',
  linkHoverBgColor = 'hover:bg-secondary',
  linkHoverTextColor = 'hover:text-white',
  dividerColor = 'bg-primary/10',
}: SectionHeaderProps) {
  
  // Return skeleton if in skeleton mode
  if (skeleton) {
    return <SectionHeaderSkeleton />;
  }

  const content = (
<div className={`mb-4 md:mb-4 ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          {badge && (
<span className={`inline-block ${badgeBgColor} ${badgeTextColor} text-[10px] sm:text-xs font-bold tracking-widest uppercase px-2 sm:px-3 py-0.5 sm:py-1 rounded-full mb-2 sm:mb-3 ${badgeClassName}`}>              {badge}
            </span>
          )}
<h2 className={`text-2xl sm:text-4xl lg:text-5xl xl:text-6xl font-bold ${titleColor} mb-4 ${titleClassName}`}>            {title}{' '}
            {highlight && (
              <span className={`italic  text-red-500 relative${highlightColor}`}>
                {highlight}
                
              </span>
            )}
          </h2>
          
          {subtitle && (
<p className={`mt-2 sm:mt-3 text-xs sm:text-sm ${subtitleColor} max-w-lg ${subtitleClassName}`}>
              {subtitle}
            </p>
          )}
        </div>

        {linkText && linkHref && (
          <Link
            href={linkHref}
className={`inline-flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-semibold border border-secondary rounded-xl px-3 sm:px-4 py-1.5 sm:py-2 transition-all ${linkBgColor} ${linkTextColor} ${linkHoverBgColor} ${linkHoverTextColor} ${linkClassName}`}          >
            {linkText}
        
<svg className="w-3 h-3 sm:w-4 sm:h-4 transition-transform duration-300 group-hover:translate-x-1"              fill="none" 
              stroke="currentColor" 
              strokeWidth={1.5} 
              viewBox="0 0 24 24" 
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
            </svg>
          </Link>
        )}
      </div>
      {withDivider && (
<div className={`mt-4 sm:mt-8 w-full h-px ${dividerColor} ${dividerClassName}`} />
      )}
    </div>
  );

  // Wrap in Framer Motion if animation is enabled
  if (withAnimation) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8 }}
      >
        {content}
      </motion.div>
    );
  }

  return content;
}