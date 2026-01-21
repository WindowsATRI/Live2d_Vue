import { initWidget } from './widget.ts';


// Recommended to use absolute path for live2d_path parameter
// live2d_path 参数建议使用绝对路径
// const live2d_path = 'https://fastly.jsdelivr.net/npm/live2d-widgets@1.0.0-rc.6/dist/';
// const live2d_path = '../dist/';

// Method to encapsulate asynchronous resource loading
// 封装异步加载资源的方法
function loadExternalResource(url, type) {
    return new Promise((resolve, reject) => {
        let tag;

        if (type === 'css') {
            tag = document.createElement('link');
            tag.rel = 'stylesheet';
            tag.href = url;
        }
        else if (type === 'js') {
            tag = document.createElement('script');
            tag.type = 'module';
            tag.src = url;
        }
        if (tag) {
            tag.onload = () => resolve(url);
            tag.onerror = () => reject(url);
            document.head.appendChild(tag);
        }
    });
}

let imageHooked = false;
async function initLive2D(element) {
  const modulePath = '/live2d/dist/';
 // 如果担心手机上显示效果不佳，可以根据屏幕宽度来判断是否加载
 // if (screen.width < 768) return;
 // 避免图片资源跨域问题
    if (!imageHooked) {
        const OriginalImage = window.Image;
        window.Image = function (...args) {
            const img = new OriginalImage(...args);
            img.crossOrigin = 'anonymous';
            return img;
        };
        window.Image.prototype = OriginalImage.prototype;
        imageHooked = true;
    }
 //
    await Promise.all([
        loadExternalResource(modulePath + 'waifu.css', 'css'),
        loadExternalResource(modulePath + 'waifu-tips.js', 'js')
    ]);

    initWidget({
        element: element,
        waifuPath: modulePath + 'waifu-tips.json',
        cubism2Path: modulePath + 'live2d.min.js',
        cubism5Path: modulePath+'live2dcubismcore.min.js',
        tools: ['hitokoto', 'asteroids', 'switch-model', 'switch-texture', 'photo', 'info', 'quit'],
        logLevel: 'warn',
        drag: false
    });


 //    console.log(
 //        `\n%cLive2D%cWidget%c\n`,
 //        'padding: 8px; background: #cd3e45; font-weight: bold; font-size: large; color: white;',
 //        'padding: 8px; background: #ff5450; font-size: large; color: #eee;',
 //        ''
 //    );
}
export {initLive2D,};



