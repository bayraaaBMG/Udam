import { createFileRoute } from "@tanstack/react-router";
import { Soon } from "@/components/ui";

export const Route = createFileRoute("/documents")({
  component: () => (
    <Soon
      title="Чухал баримтууд"
      lede="Төрсний гэрчилгээ, газрын бичиг, гэрээ зэрэг гэр бүлийн баримтыг тус бүрд нь хандах эрхтэйгээр хадгална."
    />
  ),
});
