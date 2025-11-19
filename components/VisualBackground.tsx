import React, { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Fix for TypeScript errors: Property does not exist on type 'JSX.IntrinsicElements'
// Augmenting both global JSX and React's JSX namespace to handle different TS configurations.
declare global {
  namespace JSX {
    interface IntrinsicElements {
      mesh: any;
      planeGeometry: any;
      shaderMaterial: any;
      ambientLight: any;
    }
  }
}

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      mesh: any;
      planeGeometry: any;
      shaderMaterial: any;
      ambientLight: any;
    }
  }
}

// Vertex Shader: Creates a gentle, flowing paper-like wave
const vertexShader = `
varying vec2 vUv;
varying float vElevation;
uniform float uTime;

void main() {
  vUv = uv;
  
  vec4 modelPosition = modelMatrix * vec4(position, 1.0);
  
  float elevation = sin(modelPosition.x * 0.5 + uTime * 0.2) * 0.3
                  + sin(modelPosition.y * 0.3 + uTime * 0.1) * 0.2;
                  
  modelPosition.z += elevation;
  vElevation = elevation;

  vec4 viewPosition = viewMatrix * modelPosition;
  vec4 projectedPosition = projectionMatrix * viewPosition;

  gl_Position = projectedPosition;
}
`;

// Fragment Shader: Elegant magazine-style cream gradients
const fragmentShader = `
varying vec2 vUv;
varying float vElevation;

void main() {
  // Base cream/stone color
  vec3 colorA = vec3(0.98, 0.98, 0.97); // #FAFAF9
  // Subtle accent (warm grey/peach)
  vec3 colorB = vec3(0.90, 0.88, 0.85); 
  
  float mixStrength = vElevation * 0.8 + 0.5;
  vec3 color = mix(colorA, colorB, mixStrength);
  
  gl_FragColor = vec4(color, 1.0);
}
`;

const WavePlane = () => {
  const meshRef = useRef<THREE.Mesh>(null);
  
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
    }),
    []
  );

  useFrame((state) => {
    if (meshRef.current) {
      const material = meshRef.current.material as THREE.ShaderMaterial;
      material.uniforms.uTime.value = state.clock.getElapsedTime();
    }
  });

  return (
    <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -2, -5]}>
      <planeGeometry args={[15, 15, 64, 64]} />
      <shaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        wireframe={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
};

const VisualBackground: React.FC = () => {
  return (
    <div className="fixed inset-0 -z-10 w-full h-full pointer-events-none">
      <Canvas camera={{ position: [0, 4, 4], fov: 50 }}>
        <ambientLight intensity={0.5} />
        <WavePlane />
      </Canvas>
    </div>
  );
};

export default VisualBackground;