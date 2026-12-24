// Краски 1898 года: рубаха или кофта (top), порты, юбка или сарафан (low), шапка, картуз или платок (hat), волосы и борода (hair).
// Краска множится на белёное полотно, поэтому берём светлее, чем хочется увидеть. Кому что, выбирается по номеру в списке, чтобы соседи не были одинаковы
export const COLORS = {
  muzhik: { top: ['#ffffff', '#ecdcba', '#bccbe6', '#f2ece0', '#dd9a86'], low: ['#7184b4', '#a29c92', '#64708f', '#8c806e'], hat: ['#a08f7c', '#7d756e', '#c0b49c', '#6e5f54'], hair: ['#8a5a34', '#5f4534', '#b98850', '#a06a3a'] },
  baba: { top: ['#ffffff', '#f4e8d0', '#ffffff', '#e8c9bc'], low: ['#b8504e', '#6278b0', '#9a7448', '#7c8a5c', '#8c5a80'], hat: ['#ee5c40', '#fbf6ea', '#eeb650', '#cf5a7c', '#f0d8b8'], hair: ['#8a5a34'] },
  starik: { top: ['#ffffff', '#efe2c6'], low: ['#b3aa9a', '#8a93a8', '#a08f78'], hat: ['#ffffff'], hair: ['#ffffff', '#dcd6cc', '#c4bcb0'] },
  paren: { top: ['#e8503c', '#7296da', '#ffffff', '#d85a80', '#9dbb74'], low: ['#565c78', '#6b6258', '#4e5262'], hat: ['#565464', '#6e5a4a', '#4a5a72'], hair: ['#b98a50', '#7a5236', '#dcae66'] },
  devochka: { top: ['#ffffff', '#f6e9cc'], low: ['#6a94dc', '#e06450', '#e6aa4c', '#88ac6a', '#b478ac'], hat: ['#ffffff'], hair: ['#e6b870', '#c89050', '#956238', '#f4d694'] },
  malchik: { top: ['#f4e4bc', '#ffffff', '#ccd8f0', '#e8a88e'], low: ['#8d9bbd', '#aca290', '#747d94'], hat: ['#ffffff'], hair: ['#f2d68e', '#d6a860', '#9a683e'] }
}
// 1800 год: всё домотканое, краски растительные. Беленый и суровый холст, марена (красная), дубовая кора и луковая шелуха (рыжеватые), синька у баб на понёве. Ярче всех ливрейный кучер
export const COLORS_1800 = {
  muzhik: { top: ['#ffffff', '#ead9b8', '#f6eedd', '#d9c7a6', '#e2b49c'], low: ['#8f9bb8', '#c9bda6', '#8a7d6c'], hat: ['#8a7867', '#b8a88e', '#6b5a4c', '#d8cdb8'], hair: ['#8a5a34', '#5f4534', '#b98850', '#a06a3a'] },
  baba: { top: ['#ffffff', '#f6ecd6', '#fbf4e6'], low: ['#4f5f8c', '#8a4a44', '#5c5470', '#6e6048'], hat: ['#d8443a', '#b83a50', '#c98a34', '#a8483a'], hair: ['#8a5a34'] },
  starik: { top: ['#b9a588', '#cfc4ae', '#94826c'], low: ['#c4baa6', '#9a917f'], hat: ['#ffffff'], hair: ['#ffffff', '#dcd6cc', '#c4bcb0'] },
  paren: { top: ['#d88468', '#ffffff', '#b9c3cf', '#d9b070'], low: ['#8f8472', '#7d86a0', '#b3a78f'], hat: ['#ffffff'], hair: ['#b98a50', '#7a5236', '#dcae66'] },
  devochka: { top: ['#ffffff', '#f0dfba', '#dfa08c'], low: ['#ffffff'], hat: ['#d8443a', '#c98a34'], hair: ['#e6b870', '#c89050', '#956238', '#f4d694'] },
  malchik: { top: ['#ffffff', '#ead7ae', '#d8c29a'], low: ['#ffffff'], hat: ['#ffffff'], hair: ['#f2d68e', '#d6a860', '#9a683e'] },
  kucher: { top: ['#b83244'], low: ['#efe6d2'], hat: ['#4a4148'], hair: ['#f6f2ea'] }
}
export const PALETTE = { 1800: COLORS_1800 }      // год берётся из файла жителей, без года это 1898-й
// те же фигуры с приметами. Рыжая шапка только у Гриши, и живёт он только в 1898-м. Синий платок (#7f9ad0) только у женщины на лавке у дороги (ДЕТАЛИ.md, находка 4), остальным бабам его не давать
export const ALIAS = { grisha: { who: 'muzhik', dye: { top: '#ffffff', low: '#7184b4', hat: '#e8803a', hair: '#8a5a34' } } }
