/** Wide enough for a card on a phone with a sharp screen (two in a row at 430 px) and for four in a row on a desktop. */
export const CARD_WIDTH = 520;

/** The file name without its ending, as it stands in the address of the small copy. */
export const cardName = (image: string) => image.replace(/\.[^.]+$/, '').normalize(); // Astro writes the file with this spelling of ä

export const cardImage = (image: string) => `/images/cards/${cardName(image)}.webp`;
