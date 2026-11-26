import { createFileRoute } from "@tanstack/react-router";
import { Soon } from "@/components/ui";

export const Route = createFileRoute("/wisdom")({
  component: () => (
    <Soon
      title="Гэр бүлийн ухаан"
      lede="Ахмадуудын сургаал, зөвлөгөө, ерөөлийг нэг дор цуглуулж, AI туслахаар зөвшөөрөлтэйгээр хайна."
    />
  ),
});
