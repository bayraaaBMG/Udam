import { createFileRoute } from "@tanstack/react-router";
import { Soon } from "@/components/ui";

export const Route = createFileRoute("/health")({
  component: () => (
    <Soon
      title="Эрүүл мэнд"
      lede="Удамшлын өвчин, вакцин, эмчийн тэмдэглэлийг зөвхөн эзэмшигчийн тусдаа зөвшөөрлөөр хадгална."
    />
  ),
});
