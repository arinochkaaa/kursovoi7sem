export const landscapes = {
  'les.avif': 'Лес',
  'boloto.avif': 'Болото',
  'polyana.png': 'Поляна',
  'reka.jpeg': 'Берег реки',
  'holmy.avif': 'Холмы',
  'gora.avif': 'Горы',
  'ozero.jpg': 'Озеро',
  'pystynya.avif': 'Пустыня',
  'savanna.avif': 'Саванна',
  'cherrywood.avif': 'Вишнёвый лес',
  'ostrov.jpg': 'Остров',
  'arctic.avif': 'Арктика',
  'ledyanaya_peshera.avif': 'Ледяная пещера',
  'jungle.avif': 'Джунгли',
}

export function landscapeStyle(image) {
  return Object.hasOwn(landscapes, image)
    ? { '--landscape': `url("/resources/landscapes/${image}")` }
    : {}
}
