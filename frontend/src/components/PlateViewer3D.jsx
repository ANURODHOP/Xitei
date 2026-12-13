import React, { Component, Suspense, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, OrbitControls, useGLTF, useProgress } from '@react-three/drei';
import * as THREE from 'three';
import fastFoodModelUrl from '../assets/fast-foods-web.glb?url';
import fallbackBanner from '../assets/bg-junkFoods.png';

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function AutoFittedPlate({ onLoaded }) {
  const { scene } = useGLTF(fastFoodModelUrl);
  const groupRef = useRef();
  const [dragging, setDragging] = useState(false);

  // Normalize arbitrary GLB coordinates (~1000 units) to fit cleanly inside a 2.6-unit bounding sphere
  const normalizedScene = useMemo(() => {
    const clone = scene.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 2.6 / maxDim;

    clone.scale.setScalar(scale);
    clone.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    if (onLoaded) onLoaded();
    return clone;
  }, [scene, onLoaded]);

  useFrame((_, delta) => {
    if (!dragging && groupRef.current) {
      groupRef.current.rotation.y += delta * 0.35;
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
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-50/90 z-10 pointer-events-none">
      <div className="w-8 h-8 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin mb-2" />
      <p className="text-xs font-medium text-gray-500">
        Loading 3D showcase{progress > 0 ? ` (${Math.round(progress)}%)` : '...'}
      </p>
    </div>
  );
}

const PlateViewer3D = () => {
  const [ready, setReady] = useState(false);

  const fallbackUI = (
    <div className="w-full h-full flex flex-col items-center justify-center bg-gray-50 p-4 text-center">
      <img
        src={fallbackBanner}
        alt="Featured fresh food platter"
        className="w-full h-full object-cover rounded-lg"
      />
    </div>
  );

  return (
    <div className="w-full max-w-[460px] aspect-square bg-gray-50 border border-gray-200 rounded-xl overflow-hidden relative">
      <div className="absolute top-3 left-3 z-10 bg-white/90 border border-gray-200 rounded-md px-2.5 py-1 text-[11px] font-medium text-gray-700 pointer-events-none">
        Interactive 3D Preview
      </div>
      <div className="absolute top-3 right-3 z-10 bg-white/90 border border-gray-200 rounded-md px-2.5 py-1 text-[11px] font-medium text-gray-500 pointer-events-none">
        Drag to rotate
      </div>

      {!ready && <LoaderOverlay />}

      <WebGLErrorBoundary fallback={fallbackUI}>
        <Canvas
          camera={{ position: [0, 1.5, 4.0], fov: 36, near: 0.1, far: 100 }}
          dpr={[1, 2]}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          style={{ background: 'transparent' }}
        >
          <ambientLight intensity={1.1} />
          <hemisphereLight args={['#ffffff', '#e5e7eb', 0.9]} />
          <directionalLight position={[4, 6, 4]} intensity={1.8} />
          <directionalLight position={[-4, 3, -3]} intensity={0.7} />
          <Suspense fallback={null}>
            <AutoFittedPlate onLoaded={() => setReady(true)} />
            <ContactShadows position={[0, -0.55, 0]} opacity={0.28} scale={5} blur={2.2} far={3} />
            <OrbitControls
              enableZoom={false}
              enablePan={false}
              minPolarAngle={Math.PI / 5}
              maxPolarAngle={Math.PI / 2.1}
            />
          </Suspense>
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
};

export default PlateViewer3D;
