import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, OrbitControls, useGLTF, useProgress } from '@react-three/drei';
import * as THREE from 'three';
import fastFoodModelUrl from '../assets/fast-foods-web.glb?url';

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch() {
    if (this.props.onError) this.props.onError();
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function AutoFittedPlate({ onLoaded, reducedMotion }) {
  const { scene } = useGLTF(fastFoodModelUrl);
  const groupRef = useRef();
  const [dragging, setDragging] = useState(false);

  const normalizedScene = useMemo(() => {
    const wrapper = new THREE.Group();
    const clone = scene.clone(true);
    clone.rotation.x = -Math.PI / 2;
    wrapper.add(clone);
    wrapper.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(wrapper);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 2.7 / maxDim;

    wrapper.scale.setScalar(scale);
    wrapper.position.set(-center.x * scale, -center.y * scale + 0.05, -center.z * scale);
    return wrapper;
  }, [scene]);

  useEffect(() => {
    if (onLoaded) onLoaded();
  }, [onLoaded]);

  useFrame((_, delta) => {
    if (!dragging && !reducedMotion && groupRef.current) {
      groupRef.current.rotation.y += delta * 0.3;
    }
  });

  return (
    <group
      ref={groupRef}
      onPointerDown={() => setDragging(true)}
      onPointerUp={() => setDragging(false)}
      onPointerLeave={() => setDragging(false)}
    >
      <primitive object={normalizedScene} />
    </group>
  );
}

function LoaderOverlay() {
  const { progress } = useProgress();
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-50/92 z-10 pointer-events-none px-4 text-center">
      <div className="w-7 h-7 border-2 border-slate-300 border-t-blue-700 rounded-full animate-spin mb-2" />
      <p className="text-xs font-semibold text-slate-700">
        Loading 3D platter{progress > 0 ? ` (${Math.round(progress)}%)` : '...'}
      </p>
      <p className="text-[11px] text-slate-400 mt-0.5">Downloading interactive scene</p>
    </div>
  );
}

const PlateCanvasInner = ({ fallbackUI, onLoaded, onWebGLError, reducedMotion }) => {
  return (
    <WebGLErrorBoundary fallback={fallbackUI} onError={onWebGLError}>
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [2.8, 2.2, 3.0], fov: 36 }}
        gl={{ antialias: true, powerPreference: 'low-power' }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            if (onWebGLError) onWebGLError();
          });
        }}
      >
        <color attach="background" args={['#f8fafc']} />
        <ambientLight intensity={0.95} />
        <directionalLight position={[4, 6, 4]} intensity={1.3} />
        <directionalLight position={[-4, 3, -3]} intensity={0.45} />

        <Suspense fallback={null}>
          <AutoFittedPlate onLoaded={onLoaded} reducedMotion={reducedMotion} />
          <ContactShadows position={[0, -0.75, 0]} opacity={0.3} scale={6} blur={2} />
        </Suspense>

        <OrbitControls
          enablePan={false}
          enableZoom={false}
          minPolarAngle={Math.PI / 5}
          maxPolarAngle={Math.PI / 2.2}
          rotateSpeed={0.8}
        />
      </Canvas>
      <LoaderOverlayCheck />
    </WebGLErrorBoundary>
  );
};

function LoaderOverlayCheck() {
  const { active } = useProgress();
  if (!active) return null;
  return <LoaderOverlay />;
}

export default PlateCanvasInner;
