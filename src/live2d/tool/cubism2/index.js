/* global document, window, Event, Live2D */
import { L2DMatrix44, L2DTargetPoint, L2DViewMatrix } from './Live2DFramework.js';
import LAppDefine from './LAppDefine.js';
import MatrixStack from './utils/MatrixStack.js';
import LAppLive2DManager from './LAppLive2DManager.js';
import logger from '../logger.ts';

function normalizePoint(x, y, x0, y0, w, h) {
  const dx = x - x0;
  const dy = y - y0;

  let targetX = 0, targetY = 0;

  if (dx >= 0) {
    targetX = dx / (w - x0);
  } else {
    targetX = dx / x0;
  }
  if (dy >= 0) {
    targetY = dy / (h - y0);
  } else {
    targetY = dy / y0;
  }
  return {
    vx: targetX,
    vy: -targetY
  };
}

class Cubism2Model {
  constructor() {
    this.live2DMgr = new LAppLive2DManager();

    this.isDrawStart = false;
    this.isModelLoaded = false; // 新增：标记模型是否加载完成

    this.gl = null;
    this.canvas = null;

    this.dragMgr = null; /*new L2DTargetPoint();*/
    this.viewMatrix = null; /*new L2DViewMatrix();*/
    this.projMatrix = null; /*new L2DMatrix44()*/
    this.deviceToScreen = null; /*new L2DMatrix44();*/

    this.oldLen = 0;

    this._boundMouseEvent = this.mouseEvent.bind(this);
    this._boundTouchEvent = this.touchEvent.bind(this);
  }

  initL2dCanvas(canvasId) {
    this.canvas = document.getElementById(canvasId);

    if (this.canvas.addEventListener) {
      this.canvas.addEventListener('mousewheel', this._boundMouseEvent, false);
      this.canvas.addEventListener('click', this._boundMouseEvent, false);

      document.addEventListener('mousemove', this._boundMouseEvent, false);
      document.addEventListener('mouseout', this._boundMouseEvent, false);
      this.canvas.addEventListener('contextmenu', this._boundMouseEvent, false);

      this.canvas.addEventListener('touchstart', this._boundTouchEvent, false);
      this.canvas.addEventListener('touchend', this._boundTouchEvent, false);
      this.canvas.addEventListener('touchmove', this._boundTouchEvent, false);
    }
  }

  async init(canvasId, modelSettingPath, modelSetting) {
    this.initL2dCanvas(canvasId);
    const width = this.canvas.width;
    const height = this.canvas.height;

    this.dragMgr = new L2DTargetPoint();

    const ratio = height / width;
    const left = LAppDefine.VIEW_LOGICAL_LEFT;
    const right = LAppDefine.VIEW_LOGICAL_RIGHT;
    const bottom = -ratio;
    const top = ratio;

    this.viewMatrix = new L2DViewMatrix();
    this.viewMatrix.setScreenRect(left, right, bottom, top);
    this.viewMatrix.setMaxScreenRect(
        LAppDefine.VIEW_LOGICAL_MAX_LEFT,
        LAppDefine.VIEW_LOGICAL_MAX_RIGHT,
        LAppDefine.VIEW_LOGICAL_MAX_BOTTOM,
        LAppDefine.VIEW_LOGICAL_MAX_TOP,
    );
    this.viewMatrix.setMaxScale(LAppDefine.VIEW_MAX_SCALE);
    this.viewMatrix.setMinScale(LAppDefine.VIEW_MIN_SCALE);

    this.projMatrix = new L2DMatrix44();
    this.projMatrix.multScale(1, width / height);

    this.deviceToScreen = new L2DMatrix44();
    this.deviceToScreen.multTranslate(-width / 2.0, -height / 2.0);
    this.deviceToScreen.multScale(2 / width, -2 / width);

    // https://stackoverflow.com/questions/26783586/canvas-todataurl-returns-blank-image
    this.gl = this.canvas.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true });
    if (!this.gl) {
      logger.error('Failed to create WebGL context.');
      return;
    }

    Live2D.setGL(this.gl);
    this.gl.clearColor(0.0, 0.0, 0.0, 0.0);

    try {
      // 模型加载成功后标记状态
      await this.changeModelWithJSON(modelSettingPath, modelSetting);
      this.isModelLoaded = true; // 新增：模型加载完成
      this.startDraw();
    } catch (err) {
      logger.error('Model load failed:', err);
      this.isModelLoaded = false; // 加载失败标记
    }
  }

  destroy() {
    // 1. Unbind canvas events
    if (this.canvas) {
      this.canvas.removeEventListener('mousewheel', this._boundMouseEvent, false);
      this.canvas.removeEventListener('click', this._boundMouseEvent, false);
      document.removeEventListener('mousemove', this._boundMouseEvent, false);
      document.removeEventListener('mouseout', this._boundMouseEvent, false);
      this.canvas.removeEventListener('contextmenu', this._boundMouseEvent, false);

      this.canvas.removeEventListener('touchstart', this._boundTouchEvent, false);
      this.canvas.removeEventListener('touchend', this._boundTouchEvent, false);
      this.canvas.removeEventListener('touchmove', this._boundTouchEvent, false);
    }

    // 2. Stop animation
    if (this._drawFrameId) {
      window.cancelAnimationFrame(this._drawFrameId);
      this._drawFrameId = null;
    }
    this.isDrawStart = false;
    this.isModelLoaded = false; // 新增：销毁时重置状态

    // 3. Release Live2D related resources
    if (this.live2DMgr && typeof this.live2DMgr.release === 'function') {
      this.live2DMgr.release();
    }

    // 4. Clean up WebGL resources (if any)
    if (this.gl) {
      // Implemented via resetCanvas
    }

    // 5. Clear references to assist GC
    this.canvas = null;
    this.gl = null;
    this.dragMgr = null;
    this.viewMatrix = null;
    this.projMatrix = null;
    this.deviceToScreen = null;
  }

  startDraw() {
    if (!this.isDrawStart) {
      this.isDrawStart = true;
      const tick = () => {
        this.draw();
        this._drawFrameId = window.requestAnimationFrame(tick, this.canvas);
      };
      tick();
    }
  }

  draw() {
    MatrixStack.reset();
    MatrixStack.loadIdentity();

    if (this.dragMgr) { // 新增：校验 dragMgr 存在
      this.dragMgr.update();
      this.live2DMgr.setDrag(this.dragMgr.getX(), this.dragMgr.getY());
    }

    if (this.gl) { // 新增：校验 gl 存在
      this.gl.clear(this.gl.COLOR_BUFFER_BIT);
    }

    MatrixStack.multMatrix(this.projMatrix?.getArray() || []); // 新增：可选链
    MatrixStack.multMatrix(this.viewMatrix?.getArray() || []); // 新增：可选链
    MatrixStack.push();

    const model = this.live2DMgr?.getModel(); // 新增：可选链

    if (!model || !model.initialized || model.updating) { // 新增：多层校验
      MatrixStack.pop();
      return;
    }

    model.update();
    model.draw(this.gl);

    MatrixStack.pop();
  }

  async changeModel(modelSettingPath) {
    this.isModelLoaded = false; // 切换模型时标记为未加载
    await this.live2DMgr.changeModel(this.gl, modelSettingPath);
    this.isModelLoaded = true; // 切换完成标记
  }

  async changeModelWithJSON(modelSettingPath, modelSetting) {
    this.isModelLoaded = false; // 加载前标记为未加载
    await this.live2DMgr.changeModelWithJSON(this.gl, modelSettingPath, modelSetting);
    this.isModelLoaded = true; // 加载完成标记
  }

  modelScaling(scale) {
    if (!this.viewMatrix) return; // 新增：校验 viewMatrix 存在

    const isMaxScale = this.viewMatrix.isMaxScale();
    const isMinScale = this.viewMatrix.isMinScale();

    this.viewMatrix.adjustScale(0, 0, scale);

    if (!isMaxScale && this.viewMatrix.isMaxScale()) {
      this.live2DMgr.maxScaleEvent();
    }

    if (!isMinScale && this.viewMatrix.isMinScale()) {
      this.live2DMgr.minScaleEvent();
    }
  }

  modelTurnHead(event) {
    // 核心修复：多层非空校验，仅模型加载完成后执行
    if (!this.isModelLoaded || !this.canvas || !this.live2DMgr) {
      return;
    }

    const rect = this.canvas.getBoundingClientRect();
    const { vx, vy } = normalizePoint(event.clientX, event.clientY, rect.left + rect.width / 2, rect.top + rect.height / 2, window.innerWidth, window.innerHeight);

    logger.trace(
        'onMouseDown device( x:' +
        event.clientX +
        ' y:' +
        event.clientY +
        ' ) view( x:' +
        vx +
        ' y:' +
        vy +
        ')',
    );

    this.dragMgr?.setPoint(vx, vy); // 新增：可选链
    this.live2DMgr.tapEvent(vx, vy);

    // 核心修复：先校验 model 存在，再调用 hitTest
    const model = this.live2DMgr.getModel();
    if (model && typeof model.hitTest === 'function') {
      if (model.hitTest(LAppDefine.HIT_AREA_BODY, vx, vy)) {
        window.dispatchEvent(new Event('live2d:tapbody'));
      }
    }
  }

  followPointer(event) {
    // 核心修复：多层非空校验，避免 null 调用
    if (!this.isModelLoaded || !this.canvas || !this.live2DMgr) {
      return;
    }

    const rect = this.canvas.getBoundingClientRect();
    const { vx, vy } = normalizePoint(event.clientX, event.clientY, rect.left + rect.width / 2, rect.top + rect.height / 2, window.innerWidth, window.innerHeight);

    logger.trace(
        'onMouseMove device( x:' +
        event.clientX +
        ' y:' +
        event.clientY +
        ' ) view( x:' +
        vx +
        ' y:' +
        vy +
        ')',
    );

    this.dragMgr?.setPoint(vx, vy); // 新增：可选链

    // 核心修复：先获取 model 并校验 hitTest 方法存在
    const model = this.live2DMgr.getModel();
    if (model && typeof model.hitTest === 'function') {
      if (model.hitTest(LAppDefine.HIT_AREA_BODY, vx, vy)) {
        window.dispatchEvent(new Event('live2d:hoverbody'));
      }
    }
  }

  lookFront() {
    this.dragMgr?.setPoint(0, 0); // 新增：可选链
  }

  mouseEvent(e) {
    e.preventDefault();

    // 新增：模型未加载时，仅处理必要事件（滚轮缩放），跳过交互
    if (!this.isModelLoaded) {
      if (e.type === 'mousewheel') {
        if (e.wheelDelta > 0) this.modelScaling(1.1);
        else this.modelScaling(0.9);
      }
      return; // 跳过其他交互事件
    }

    if (e.type == 'mousewheel') {
      if (e.wheelDelta > 0) this.modelScaling(1.1);
      else this.modelScaling(0.9);
    } else if (e.type == 'click' || e.type == 'contextmenu') {
      this.modelTurnHead(e);
    } else if (e.type == 'mousemove') {
      this.followPointer(e);
    } else if (e.type == 'mouseout') {
      this.lookFront();
    }
  }

  touchEvent(e) {
    e.preventDefault();

    // 新增：模型未加载时跳过触摸交互
    if (!this.isModelLoaded) return;

    const touch = e.touches[0];
    if (!touch) return;

    if (e.type == 'touchstart') {
      if (e.touches.length == 1) this.modelTurnHead(touch);
    } else if (e.type == 'touchmove') {
      this.followPointer(touch);

      if (e.touches.length == 2) {
        const touch1 = e.touches[0];
        const touch2 = e.touches[1];

        const len =
            Math.pow(touch1.pageX - touch2.pageX, 2) +
            Math.pow(touch1.pageY - touch2.pageY, 2);
        if (this.oldLen - len < 0) this.modelScaling(1.025);
        else this.modelScaling(0.975);

        this.oldLen = len;
      }
    } else if (e.type == 'touchend') {
      this.lookFront();
    }
  }

  transformViewX(deviceX) {
    if (!this.deviceToScreen || !this.viewMatrix) return 0; // 新增：校验
    const screenX = this.deviceToScreen.transformX(deviceX);
    return this.viewMatrix.invertTransformX(screenX);
  }

  transformViewY(deviceY) {
    if (!this.deviceToScreen || !this.viewMatrix) return 0; // 新增：校验
    const screenY = this.deviceToScreen.transformY(deviceY);
    return this.viewMatrix.invertTransformY(screenY);
  }

  transformScreenX(deviceX) {
    return this.deviceToScreen?.transformX(deviceX) || 0; // 新增：可选链
  }

  transformScreenY(deviceY) {
    return this.deviceToScreen?.transformY(deviceY) || 0; // 新增：可选链
  }
}

export default Cubism2Model;