using System;
using System.Collections.Generic;
using System.Reflection;

namespace AutoClip
{
    /// <summary>
    ///     Watches the game while any clip is recorded, whatever its scene and AutoPlayer, and adds what it saw to the
    ///     <see cref="ClipReport" />. For checks that apply to many scenes, such as the music keeping time.
    /// </summary>
    /// <remarks>
    ///     The runner creates one of every non-abstract subclass for each clip (they need a public parameterless
    ///     constructor). A probe for something the scene does not have should do nothing.
    /// </remarks>
    public abstract class ClipProbe
    {
        /// <summary>Called once the AutoPlayer has started, on the first frame of the clip.</summary>
        public virtual void Begin()
        {
        }

        /// <summary>Called on every frame of the clip, after the game's own updates.</summary>
        public virtual void Frame()
        {
        }

        /// <summary>Called after the last frame of the clip, to fill in the report.</summary>
        public abstract void End(ClipReport report);

        internal static List<ClipProbe> CreateAll()
        {
            var probes = new List<ClipProbe>();
            foreach (var assembly in AppDomain.CurrentDomain.GetAssemblies())
            {
                Type[] types;
                try
                {
                    types = assembly.GetTypes();
                }
                catch (ReflectionTypeLoadException ex)
                {
                    types = ex.Types;
                }

                foreach (var type in types)
                {
                    if (type == null || type.IsAbstract || !typeof(ClipProbe).IsAssignableFrom(type)) continue;
                    if (type.GetConstructor(Type.EmptyTypes) == null) continue;
                    probes.Add((ClipProbe)Activator.CreateInstance(type));
                }
            }

            return probes;
        }
    }
}
