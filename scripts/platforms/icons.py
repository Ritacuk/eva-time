"""Resize the project's own clock icon; requires Pillow only when regenerating icons."""
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[2];image=Image.open(root/'public/icon-512.png').convert('RGBA');res=root/'platforms/android/app/src/main/res'
for name,size in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
 folder=res/('mipmap-'+name);folder.mkdir(exist_ok=True)
 for filename in ['ic_launcher.png','ic_launcher_round.png']:image.resize((size,size),Image.Resampling.LANCZOS).save(folder/filename)
 canvas=Image.new('RGBA',(round(size*2.25),round(size*2.25)),(0,0,0,255));thumb=image.resize((round(size*1.5),round(size*1.5)),Image.Resampling.LANCZOS);canvas.paste(thumb,((canvas.width-thumb.width)//2,(canvas.height-thumb.height)//2));canvas.save(folder/'ic_launcher_foreground.png')
for file in res.glob('drawable*/splash.png'):Image.new('RGB',(32,32),'black').save(file)
background=res/'values/ic_launcher_background.xml';background.write_text('<?xml version="1.0" encoding="utf-8"?><resources><color name="ic_launcher_background">#000000</color></resources>\n')
