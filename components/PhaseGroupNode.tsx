
import React, { memo } from 'react';

const PhaseGroupNode = ({ data, style }: any) => {
  return (
    <div 
      className="relative w-full h-full rounded-xl bg-gray-900/40 border-2 border-dashed border-gray-700 transition-all group"
      style={style}
    >
      <div className="absolute -top-3 left-4 bg-gray-900 px-2 text-[10px] font-mono font-bold text-gray-500 uppercase tracking-widest border border-gray-700 rounded group-hover:text-cyan-500 group-hover:border-cyan-900 transition-colors">
        {data.label}
      </div>
      {/* 
         In React Flow, Group Nodes render behind their children by default if zIndex is handled correctly.
         This component serves as the visual background for the cluster.
      */}
    </div>
  );
};

export default memo(PhaseGroupNode);
