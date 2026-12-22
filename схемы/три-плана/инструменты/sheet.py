from PIL import Image
im=Image.new('RGB',(2000,1875))
for i,k in enumerate('abv'):
  for j,y in enumerate((1898,1943)): im.paste(Image.open(f'/tmp/{k}{y}.jpg').resize((1000,625)),(j*1000,i*625))
im.save('/tmp/v.jpg',quality=88)
