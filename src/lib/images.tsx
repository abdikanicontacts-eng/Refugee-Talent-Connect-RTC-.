import React, { useState } from 'react';
import { Briefcase } from 'lucide-react';

export const RTC_IMAGES = {
  heroCollaboration: '/src/assets/images/hero_talent_collaboration_1795782674576.jpg',
  mentorshipCoaching: '/src/assets/images/mentorship_career_coaching_1795782675259.jpg',
  digitalLearning: '/src/assets/images/skills_digital_learning_1795782674916.jpg',
  interviewOffice: '/src/assets/images/interview_opportunity_office_1795782674983.jpg',
} as const;

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({ src, alt, className = '', fallbackTitle }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#071B49] via-[#123C94] to-[#168BFF]/80 text-white p-6 ${className}`}
      >
        <Briefcase className="w-8 h-8 text-[#8DEBFF] mb-2" />
        {fallbackTitle && <p className="text-sm font-medium text-white/90 text-center">{fallbackTitle}</p>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
