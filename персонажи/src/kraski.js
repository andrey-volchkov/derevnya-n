// Краски 1898 года: рубаха или кофта (top), порты, юбка или сарафан (low), шапка, картуз или платок (hat), волосы и борода (hair).
// Краска множится на белёное полотно, поэтому берём светлее, чем хочется увидеть. Кому что, выбирается по номеру в списке, чтобы соседи не были одинаковы
export const COLORS = {
  muzhik: { top: ['#ffffff', '#ecdcba', '#bccbe6', '#f2ece0', '#dd9a86'], low: ['#7184b4', '#a29c92', '#64708f', '#8c806e'], hat: ['#a08f7c', '#7d756e', '#c0b49c', '#6e5f54'], hair: ['#8a5a34', '#5f4534', '#b98850', '#a06a3a'] },
  baba: { top: ['#ffffff', '#f4e8d0', '#ffffff', '#e8c9bc'], low: ['#b8504e', '#6278b0', '#9a7448', '#7c8a5c', '#8c5a80'], hat: ['#ee5c40', '#fbf6ea', '#eeb650', '#7f9ad0', '#f0d8b8'], hair: ['#8a5a34'] },
  starik: { top: ['#ffffff', '#efe2c6'], low: ['#b3aa9a', '#8a93a8', '#a08f78'], hat: ['#ffffff'], hair: ['#ffffff', '#dcd6cc', '#c4bcb0'] },
  paren: { top: ['#e8503c', '#7296da', '#ffffff', '#d85a80', '#9dbb74'], low: ['#565c78', '#6b6258', '#4e5262'], hat: ['#565464', '#6e5a4a', '#4a5a72'], hair: ['#b98a50', '#7a5236', '#dcae66'] },
  devochka: { top: ['#ffffff', '#f6e9cc'], low: ['#6a94dc', '#e06450', '#e6aa4c', '#88ac6a', '#b478ac'], hat: ['#ffffff'], hair: ['#e6b870', '#c89050', '#956238', '#f4d694'] },
  malchik: { top: ['#f4e4bc', '#ffffff', '#ccd8f0', '#e8a88e'], low: ['#8d9bbd', '#aca290', '#747d94'], hat: ['#ffffff'], hair: ['#f2d68e', '#d6a860', '#9a683e'] }
}
// те же фигуры с приметами. Рыжая шапка только у Гриши
export const ALIAS = { grisha: { who: 'muzhik', dye: { top: '#ffffff', low: '#7184b4', hat: '#e8803a', hair: '#8a5a34' } } }
