import React, { forwardRef, useEffect, useImperativeHandle } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

const DIM = 'rgba(0,0,0,0.55)';

export interface CropRect {
  originX: number;
  originY: number;
  width: number;
  height: number;
}

export interface CropOverlayRef {
  getCrop: () => CropRect;
}

interface Props {
  containerWidth: number;
  containerHeight: number;
  imageNaturalWidth: number;
  imageNaturalHeight: number;
}

function calcImageArea(cW: number, cH: number, iW: number, iH: number) {
  const scale = Math.min(cW / iW, cH / iH);
  return {
    ox: (cW - iW * scale) / 2,
    oy: (cH - iH * scale) / 2,
    rW: iW * scale,
    rH: iH * scale,
    scale,
  };
}

export const CropOverlay = forwardRef<CropOverlayRef, Props>(function CropOverlay(
  { containerWidth, containerHeight, imageNaturalWidth, imageNaturalHeight },
  ref
) {
  const minDim = Math.min(containerWidth, containerHeight);
  // All sizes relative to container — works on any screen size
  const handle = Math.round(minDim * 0.16);
  const minCrop = Math.round(minDim * 0.15);
  const bracketSize = Math.round(handle * 0.55);
  const bracketThick = Math.max(3, Math.round(handle * 0.09));

  const { ox, oy, rW, rH, scale } = calcImageArea(
    containerWidth,
    containerHeight,
    imageNaturalWidth,
    imageNaturalHeight
  );

  const L = useSharedValue(ox);
  const T = useSharedValue(oy);
  const R = useSharedValue(ox + rW);
  const B = useSharedValue(oy + rH);

  // All image-area params as SharedValues so gesture worklets can access them
  const oxSV = useSharedValue(ox);
  const oySV = useSharedValue(oy);
  const rWSV = useSharedValue(rW);
  const rHSV = useSharedValue(rH);
  const scaleSV = useSharedValue(scale);
  const cWSV = useSharedValue(containerWidth);
  const cHSV = useSharedValue(containerHeight);
  const handleSV = useSharedValue(handle);
  const minCropSV = useSharedValue(minCrop);

  useEffect(() => {
    const area = calcImageArea(
      containerWidth,
      containerHeight,
      imageNaturalWidth,
      imageNaturalHeight
    );
    L.value = area.ox;
    T.value = area.oy;
    R.value = area.ox + area.rW;
    B.value = area.oy + area.rH;
    oxSV.value = area.ox;
    oySV.value = area.oy;
    rWSV.value = area.rW;
    rHSV.value = area.rH;
    scaleSV.value = area.scale;
    cWSV.value = containerWidth;
    cHSV.value = containerHeight;
    const md = Math.min(containerWidth, containerHeight);
    handleSV.value = Math.round(md * 0.16);
    minCropSV.value = Math.round(md * 0.15);
  }, [containerWidth, containerHeight, imageNaturalWidth, imageNaturalHeight]);

  useImperativeHandle(
    ref,
    () => ({
      getCrop: () => ({
        originX: Math.max(0, Math.round((L.value - oxSV.value) / scaleSV.value)),
        originY: Math.max(0, Math.round((T.value - oySV.value) / scaleSV.value)),
        width: Math.round((R.value - L.value) / scaleSV.value),
        height: Math.round((B.value - T.value) / scaleSV.value),
      }),
    }),
    []
  );

  const sTop = useAnimatedStyle(() => ({
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: T.value,
    backgroundColor: DIM,
  }));
  const sBot = useAnimatedStyle(() => ({
    position: 'absolute',
    left: 0,
    right: 0,
    top: B.value,
    height: cHSV.value - B.value,
    backgroundColor: DIM,
  }));
  const sLeft = useAnimatedStyle(() => ({
    position: 'absolute',
    left: 0,
    top: T.value,
    width: L.value,
    height: B.value - T.value,
    backgroundColor: DIM,
  }));
  const sRight = useAnimatedStyle(() => ({
    position: 'absolute',
    top: T.value,
    left: R.value,
    width: cWSV.value - R.value,
    height: B.value - T.value,
    backgroundColor: DIM,
  }));
  const sBorder = useAnimatedStyle(() => ({
    position: 'absolute',
    left: L.value,
    top: T.value,
    width: R.value - L.value,
    height: B.value - T.value,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.9)',
  }));

  // Handles positioned INSET inside the crop rect — never extend outside image area
  const sTL = useAnimatedStyle(() => ({
    position: 'absolute',
    left: L.value,
    top: T.value,
    width: handleSV.value,
    height: handleSV.value,
    justifyContent: 'flex-start',
    alignItems: 'flex-start',
  }));
  const sTR = useAnimatedStyle(() => ({
    position: 'absolute',
    left: R.value - handleSV.value,
    top: T.value,
    width: handleSV.value,
    height: handleSV.value,
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
  }));
  const sBL = useAnimatedStyle(() => ({
    position: 'absolute',
    left: L.value,
    top: B.value - handleSV.value,
    width: handleSV.value,
    height: handleSV.value,
    justifyContent: 'flex-end',
    alignItems: 'flex-start',
  }));
  const sBR = useAnimatedStyle(() => ({
    position: 'absolute',
    left: R.value - handleSV.value,
    top: B.value - handleSV.value,
    width: handleSV.value,
    height: handleSV.value,
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
  }));

  const tlSL = useSharedValue(0);
  const tlST = useSharedValue(0);
  const tlG = Gesture.Pan()
    .onStart(() => {
      'worklet';
      tlSL.value = L.value;
      tlST.value = T.value;
    })
    .onUpdate((e) => {
      'worklet';
      L.value = Math.max(
        oxSV.value,
        Math.min(R.value - minCropSV.value, tlSL.value + e.translationX)
      );
      T.value = Math.max(
        oySV.value,
        Math.min(B.value - minCropSV.value, tlST.value + e.translationY)
      );
    });

  const trSR = useSharedValue(0);
  const trST = useSharedValue(0);
  const trG = Gesture.Pan()
    .onStart(() => {
      'worklet';
      trSR.value = R.value;
      trST.value = T.value;
    })
    .onUpdate((e) => {
      'worklet';
      R.value = Math.max(
        L.value + minCropSV.value,
        Math.min(oxSV.value + rWSV.value, trSR.value + e.translationX)
      );
      T.value = Math.max(
        oySV.value,
        Math.min(B.value - minCropSV.value, trST.value + e.translationY)
      );
    });

  const blSL = useSharedValue(0);
  const blSB = useSharedValue(0);
  const blG = Gesture.Pan()
    .onStart(() => {
      'worklet';
      blSL.value = L.value;
      blSB.value = B.value;
    })
    .onUpdate((e) => {
      'worklet';
      L.value = Math.max(
        oxSV.value,
        Math.min(R.value - minCropSV.value, blSL.value + e.translationX)
      );
      B.value = Math.max(
        T.value + minCropSV.value,
        Math.min(oySV.value + rHSV.value, blSB.value + e.translationY)
      );
    });

  const brSR = useSharedValue(0);
  const brSB = useSharedValue(0);
  const brG = Gesture.Pan()
    .onStart(() => {
      'worklet';
      brSR.value = R.value;
      brSB.value = B.value;
    })
    .onUpdate((e) => {
      'worklet';
      R.value = Math.max(
        L.value + minCropSV.value,
        Math.min(oxSV.value + rWSV.value, brSR.value + e.translationX)
      );
      B.value = Math.max(
        T.value + minCropSV.value,
        Math.min(oySV.value + rHSV.value, brSB.value + e.translationY)
      );
    });

  const bracket = {
    tl: {
      width: bracketSize,
      height: bracketSize,
      borderTopWidth: bracketThick,
      borderLeftWidth: bracketThick,
      borderTopLeftRadius: 2,
      borderColor: 'white',
    },
    tr: {
      width: bracketSize,
      height: bracketSize,
      borderTopWidth: bracketThick,
      borderRightWidth: bracketThick,
      borderTopRightRadius: 2,
      borderColor: 'white',
    },
    bl: {
      width: bracketSize,
      height: bracketSize,
      borderBottomWidth: bracketThick,
      borderLeftWidth: bracketThick,
      borderBottomLeftRadius: 2,
      borderColor: 'white',
    },
    br: {
      width: bracketSize,
      height: bracketSize,
      borderBottomWidth: bracketThick,
      borderRightWidth: bracketThick,
      borderBottomRightRadius: 2,
      borderColor: 'white',
    },
  } as const;

  return (
    <View
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
      pointerEvents="box-none"
    >
      <Animated.View style={sTop} pointerEvents="none" />
      <Animated.View style={sBot} pointerEvents="none" />
      <Animated.View style={sLeft} pointerEvents="none" />
      <Animated.View style={sRight} pointerEvents="none" />
      <Animated.View style={sBorder} pointerEvents="none" />

      <GestureDetector gesture={tlG}>
        <Animated.View style={sTL}>
          <View style={bracket.tl} />
        </Animated.View>
      </GestureDetector>

      <GestureDetector gesture={trG}>
        <Animated.View style={sTR}>
          <View style={bracket.tr} />
        </Animated.View>
      </GestureDetector>

      <GestureDetector gesture={blG}>
        <Animated.View style={sBL}>
          <View style={bracket.bl} />
        </Animated.View>
      </GestureDetector>

      <GestureDetector gesture={brG}>
        <Animated.View style={sBR}>
          <View style={bracket.br} />
        </Animated.View>
      </GestureDetector>
    </View>
  );
});
