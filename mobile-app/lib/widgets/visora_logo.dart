import 'package:material_ui/material_ui.dart';
import '../theme/app_theme.dart';

class VisoraLogo extends StatelessWidget {
  final double size;
  final bool showSubtitle;

  const VisoraLogo({
    super.key,
    this.size = 44,
    this.showSubtitle = true,
  });

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Semantics(
      label: 'Visora Smart Neighbourhood Access',
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: size,
            height: size,
            decoration: BoxDecoration(
              gradient: VisoraColors.brandGradient,
              borderRadius: BorderRadius.circular(size * 0.28),
              boxShadow: [
                BoxShadow(
                  color: VisoraColors.royalBlue.withValues(alpha: 0.28),
                  blurRadius: 12,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: Icon(
              Icons.shield_rounded,
              color: VisoraColors.pureWhite,
              size: size * 0.56,
            ),
          ),
          const SizedBox(width: 12),
          Flexible(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'Visora',
                  style: textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800),
                  overflow: TextOverflow.ellipsis,
                ),
                if (showSubtitle)
                  Text(
                    'Smart Neighbourhood Access',
                    style: textTheme.bodyMedium?.copyWith(fontSize: 12),
                    overflow: TextOverflow.ellipsis,
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
