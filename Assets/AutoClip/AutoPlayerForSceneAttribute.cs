using System;

namespace AutoClip
{
    /// <summary>
    ///     Registers an <see cref="AutoPlayer" /> subclass for a scene, so the scene itself does not need to contain it.
    ///     The runner adds the component at runtime when the active scene matches.
    /// </summary>
    /// <remarks>
    ///     <para>
    ///         <see cref="Scene" /> is either a project-relative scene path, such as
    ///         <c>Assets/Scenes/DungeonTest.unity</c>, or a scene name, such as <c>DungeonTest</c>. A path is matched
    ///         first, since several scenes can share a name.
    ///     </para>
    ///     <para>An AutoPlayer placed in the scene takes precedence over a registered one.</para>
    ///     <para>
    ///         <see cref="Variant" /> registers it for another clip of the same scene instead, recorded when the scene
    ///         list names it as <c>path@variant</c> (say <c>Assets/Game/Scenes/DungeonTest.unity@codex</c>), to show one
    ///         feature. Without a variant it plays the scene's main clip.
    ///     </para>
    /// </remarks>
    [AttributeUsage(AttributeTargets.Class, AllowMultiple = true, Inherited = false)]
    public sealed class AutoPlayerForSceneAttribute : Attribute
    {
        public AutoPlayerForSceneAttribute(string scene)
        {
            Scene = scene;
        }

        public string Scene { get; }

        /// <summary>The clip it plays, such as <c>codex</c>; null or empty for the scene's main clip.</summary>
        public string Variant { get; set; }
    }
}
