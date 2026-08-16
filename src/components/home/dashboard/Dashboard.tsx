"use client";

import CurriculumCard from "./CurriculumCard";
import TestimonialCard from "./TestimonialCard";
import PricingRow from "./PricingRow";
import CtaCard from "./CtaCard";

export default function Dashboard() {
  return (
    <section className="relative pb-16">
      <div className="mx-auto max-w-[1600px] px-6">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7"><CurriculumCard /></div>
          <div className="lg:col-span-5"><TestimonialCard /></div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-8"><PricingRow /></div>
          <div className="lg:col-span-4"><CtaCard /></div>
        </div>
      </div>
    </section>
  );
}
