"use client";

import { useRef } from "react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { linkVariants } from "@/components/ui/link";
import { cn } from "@/lib/utils";

/** Every line here describes what the code does. If that changes, this has to change too. */
const SECTIONS = [
  {
    title: "Your recording",
    text: "It lives in this tab's memory and nowhere else. Close or refresh the page and it's gone, unless you saved it.",
  },
  {
    title: "The analysis",
    text: "Whisper, an open speech model, does the listening right in your browser. Your audio and transcript are never sent anywhere.",
  },
  {
    title: "What does go online",
    text: "Loading the page, like on any website. The first time you record, your browser also fetches the speech model, about 80\u00a0MB, from Hugging Face and jsDelivr. They and Vercel, which hosts Umless, see an ordinary web request with your IP address. Never your voice.",
  },
  {
    title: "What we remember",
    text: "Only whether you picked light or dark, and only in your own browser. No accounts, no cookies, no analytics.",
  },
];

/** A dialog rather than a page: the footer also sits under the results, where leaving loses the take. */
export function PrivacyDialog() {
  const titleRef = useRef<HTMLHeadingElement>(null);

  return (
    <Dialog>
      <DialogTrigger className={cn(linkVariants({ variant: "nav" }), "cursor-pointer")}>
        Privacy
      </DialogTrigger>
      {/* Starts at the title, so screen readers and long phones begin at the top. */}
      <DialogContent initialFocus={titleRef}>
        <DialogTitle ref={titleRef} tabIndex={-1} className="pr-12 outline-none">
          Your voice stays with you
        </DialogTitle>
        <dl className="mt-8 flex flex-col gap-6">
          {SECTIONS.map(({ title, text }) => (
            <div key={title}>
              <dt className="font-display text-heading-4 font-semibold">{title}</dt>
              <dd className="mt-2 text-paragraph-regular text-copy">{text}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
