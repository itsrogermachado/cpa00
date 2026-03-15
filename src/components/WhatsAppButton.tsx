import { MessageCircle } from "lucide-react";

const WHATSAPP_NUMBER = "5521964488285";
const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=Olá! Preciso de suporte.`;

const WhatsAppButton = () => {
  return (
    <a
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Suporte via WhatsApp"
      className="fixed right-4 top-1/2 -translate-y-1/2 z-50 flex items-center justify-center w-14 h-14 rounded-full bg-[#25D366] text-white shadow-lg hover:scale-110 hover:shadow-xl transition-all duration-300 group"
    >
      <MessageCircle className="w-7 h-7 fill-white stroke-white" />
      <span className="absolute right-16 bg-card text-card-foreground text-sm px-3 py-1.5 rounded-lg shadow-md opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap pointer-events-none">
        Suporte via WhatsApp
      </span>
    </a>
  );
};

export default WhatsAppButton;
