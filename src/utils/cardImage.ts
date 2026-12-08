// Casino card image — feed ka code seedhe image path me (koi suit-rotation nahi).
// khali/"1" → back (1.jpg). (247idhub-era ka HH→SS/SS→DD/DD→HH remap HATA diya.)
const CARD_BASE = "https://versionobj.ecoassetsservice.com/v14/static/front/img/cards/"

export const getCardImage = (cardCode?: string): string => {
  if (!cardCode || cardCode === "1") {
    return `${CARD_BASE}1.jpg`
  }
  return `${CARD_BASE}${cardCode}.jpg`
}
