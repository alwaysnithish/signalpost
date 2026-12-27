'use client';
import { useEffect, useRef, type ImgHTMLAttributes } from 'react';

// A picture that fades in once it has loaded. It also catches pictures that finished loading before the page became interactive (their
// load event has already gone), and broken ones, so a picture can never be left invisible.
export default function FadeImg(props: ImgHTMLAttributes<HTMLImageElement>) {
  const r = useRef<HTMLImageElement>(null);
  useEffect(() => { if (r.current?.complete) r.current.classList.add('ready'); }, []);
  const show = (e: React.SyntheticEvent<HTMLImageElement>) => e.currentTarget.classList.add('ready');
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  return <img ref={r} loading="lazy" decoding="async" {...props} onLoad={show} onError={show} />;
}
