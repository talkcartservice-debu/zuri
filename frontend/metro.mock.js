// Mock framer-motion module for React Native compatibility
// Since framer-motion is not compatible with React Native, we provide a minimal mock

// Export empty components/functions to prevent import errors
export const motion = {};
export const AnimatePresence = () => null;
export const AnimateSharedLayout = () => null;
export const LayoutGroup = () => null;
export const LazyMotion = () => null;
export const MotionConfig = () => null;
export const MotionContext = null;
export const domAnimation = null;
export const domMax = null;
export const HTMLMotionProps = {};

// Animation functions
export const animate = () => {};
export const animationControls = () => {};
export const useAnimation = () => ({});
export const useAnimate = () => [{}, () => {}];
export const useInView = () => false;
export const useReducedMotion = () => false;
export const usePresence = () => [true, { isPresent: true }];
export const useCycle = (first, second) => [first, () => {}];

// Gesture and event handlers
export const useDragControls = () => ({});
export const useHover = () => ({});

// SVG components
export const m = {};

// Default export for common use
const mockFramerMotion = {
  motion,
  AnimatePresence,
  AnimateSharedLayout,
  LayoutGroup,
  LazyMotion,
  MotionConfig,
  MotionContext,
  domAnimation,
  domMax,
  HTMLMotionProps,
  animate,
  animationControls,
  useAnimation,
  useAnimate,
  useInView,
  useReducedMotion,
  usePresence,
  useCycle,
  useDragControls,
  useHover,
  m
};

export default mockFramerMotion;